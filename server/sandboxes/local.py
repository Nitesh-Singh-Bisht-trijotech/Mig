"""Sandbox: runs commands in an isolated workspace. Docker if available, else a restricted local fallback."""
import os, shutil, subprocess, tempfile
from pathlib import Path
from core import config

MAX_OUT = 8000  # characters returned to the model


def _is_windows():
    return os.name == "nt"


class Sandbox:
    def __init__(self, workspace=None, backend="auto", timeout=None, image="python:3.12-slim"):
        if timeout is None:
            timeout = config.env_int("EXEC_TIMEOUT", 120)
        self.workspace = Path(workspace or tempfile.mkdtemp(prefix="agent_ws_")).resolve()
        self.workspace.mkdir(parents=True, exist_ok=True)
        self.timeout, self.image = timeout, image
        if backend == "auto":
            backend = "docker" if self._docker_ok() else "local"
        if backend == "local" and _is_windows():
            raise RuntimeError("The local backend needs bash, which Windows doesn't have without WSL. "
                               "Set SANDBOX_BACKEND=daytona (or docker) in your .env file.")
        self.backend = backend

    @staticmethod
    def _docker_ok():
        if not shutil.which("docker"):
            return False
        return subprocess.run(["docker", "info"], capture_output=True).returncode == 0

    def _safe(self, rel):
        p = (self.workspace / rel).resolve()
        if p != self.workspace and self.workspace not in p.parents:
            raise PermissionError(f"path escapes workspace: {rel}")
        return p

    def run(self, command):
        if self.backend == "docker":
            cmd = ["docker", "run", "--rm", "--network", "none", "--memory", "512m",
                   "--cpus", "1", "--pids-limit", "128", "-v", f"{self.workspace}:/work",
                   "-w", "/work", self.image, "bash", "-c", command]
            kwargs = {}
        else:  # NOT isolated: only cwd and a timeout are enforced
            cmd, kwargs = ["bash", "-c", command], {"cwd": self.workspace}
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=self.timeout, **kwargs)
            out = f"exit_code={r.returncode}\n--- stdout ---\n{r.stdout}\n--- stderr ---\n{r.stderr}"
        except subprocess.TimeoutExpired:
            out = f"exit_code=-1\nTimed out after {self.timeout}s"
        return out if len(out) <= MAX_OUT else out[:MAX_OUT] + "\n...[truncated]"

    def write_file(self, path, content):
        p = self._safe(path)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content)
        return f"wrote {len(content)} chars to {path}"

    def read_file(self, path, start_line=None, end_line=None):
        p = self._safe(path)
        if not p.exists():
            return f"error: {path} not found"
        text = p.read_text(errors="replace")
        if start_line is None and end_line is None:
            return text[:MAX_OUT]
        lines = text.splitlines()
        total = len(lines)
        s = max(1, int(start_line or 1))
        e = min(total, int(end_line or total))
        if s > total:
            return f"error: start_line {s} exceeds file length ({total} lines)"
        numbered = "\n".join(f"{i}: {lines[i - 1]}" for i in range(s, e + 1))
        header = f"[{path} lines {s}-{e} of {total}]\n"
        out = header + numbered
        return out if len(out) <= MAX_OUT else out[:MAX_OUT] + "\n...[truncated]"

    def edit_file(self, path, target, replacement):
        p = self._safe(path)
        if not p.is_file():
            return f"error: {path} not found"
        text = p.read_text(errors="replace")
        count = text.count(target)
        if count == 0:
            return f"error: target text not found in {path}"
        if count > 1:
            return f"error: target text appears {count} times in {path}; provide more context to make it unique"
        p.write_text(text.replace(target, replacement, 1))
        return f"edited {path}"

    def list_dir(self, path="."):
        root = self._safe(path)
        if not root.is_dir():
            return f"error: {path} is not a directory"
        entries = []
        for p in sorted(root.iterdir()):
            rel = p.relative_to(self.workspace).as_posix()
            entries.append(f"{rel}/" if p.is_dir() else f"{rel} ({p.stat().st_size} B)")
        out = "\n".join(entries) or "(empty directory)"
        return out if len(out) <= MAX_OUT else out[:MAX_OUT] + "\n...[truncated]"

    def grep(self, pattern, path="."):
        import re
        root = self._safe(path)
        if not root.exists():
            return f"error: {path} not found"
        try:
            rx = re.compile(pattern)
        except re.error as e:
            return f"error: invalid regex: {e}"
        files = [root] if root.is_file() else sorted(p for p in root.rglob("*") if p.is_file())
        matches = []
        for f in files:
            try:
                for idx, line in enumerate(f.read_text(errors="replace").splitlines(), 1):
                    if rx.search(line):
                        rel = f.relative_to(self.workspace).as_posix()
                        matches.append(f"{rel}:{idx}: {line}")
                        if len("\n".join(matches)) > MAX_OUT:
                            return "\n".join(matches)[:MAX_OUT] + "\n...[truncated]"
            except Exception:
                continue
        return "\n".join(matches) or "No matches found."

    def upload(self, local_path):
        """Copy a file from your machine into <workspace>/uploads/. Returns its sandbox-relative path."""
        src = Path(local_path)
        if not src.is_file():
            raise FileNotFoundError(local_path)
        dest = self._safe(f"uploads/{src.name}")
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dest)
        return f"uploads/{src.name}"

    def upload_batch(self, items, base_folder="outputs"):
        """Restore multiple (rel_path, content_bytes) pairs into <workspace>/<base_folder>/.
        Returns the number of files restored."""
        count = 0
        for rel_path, content in items:
            raw = str(rel_path).replace("\\", "/")
            if not raw or raw.startswith("/") or "\x00" in raw:
                raise PermissionError(f"path escapes {base_folder}: {rel_path}")
            dest = self._safe(f"{base_folder}/{raw}")
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(content.encode("utf-8") if isinstance(content, str) else bytes(content))
            count += 1
        return count

    def download(self, path, dest_dir):
        """Copy a file out of the workspace into dest_dir on your machine. Returns the new path."""
        src = self._safe(path)
        if not src.is_file():
            raise FileNotFoundError(path)
        Path(dest_dir).mkdir(parents=True, exist_ok=True)
        out = Path(dest_dir) / src.name
        shutil.copyfile(src, out)
        return out

    def list_files(self, folder="outputs"):
        """Return {relative_path: (size, mtime)} for every file under folder, so changes can be detected."""
        root = self._safe(folder)
        if not root.is_dir():
            return {}
        out = {}
        for p in root.rglob("*"):
            if p.is_file():
                st = p.stat()
                out[p.relative_to(self.workspace).as_posix()] = (st.st_size, st.st_mtime_ns)
        return out
