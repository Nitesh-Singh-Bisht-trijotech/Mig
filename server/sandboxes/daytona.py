"""Daytona backend. Same interface as sandbox.Sandbox: run(), write_file(), read_file(), close().
If the remote sandbox expires or is deleted mid-session, it is recreated and your uploads are re-sent."""
import posixpath, shlex
from pathlib import Path
from core import config

MAX_OUT = 8000
RECOVERED_NOTE = ("\nNOTE: the previous sandbox had expired. A new empty sandbox was created and the user's "
                  "uploaded files were re-uploaded. Files you created earlier (reports, outputs) are gone; "
                  "recreate them if needed.")


class DaytonaSandbox:
    backend = "daytona"

    def __init__(self, timeout=None, client=None, create_params=None, auto_stop_minutes=60):
        if timeout is None:
            timeout = config.env_int("EXEC_TIMEOUT", 120)
        if client is None:  # real usage: needs `pip install "daytona[v0-sdk]"` and DAYTONA_API_KEY
            from daytona import Daytona
            from daytona.v0 import CreateSandboxFromSnapshotParams
            client = Daytona().v0
            create_params = CreateSandboxFromSnapshotParams(
                language="python", ephemeral=True, auto_stop_interval=auto_stop_minutes)  # idle minutes before stop+delete
        self.client, self.timeout, self._create_params = client, timeout, create_params
        self._uploaded = []      # local paths, re-uploaded if the sandbox has to be recreated
        self.recoveries = 0
        self.sandbox = self._create()
        self.workspace = "daytona-sandbox"  # display only; paths below are relative to its working dir

    def _create(self):
        return self.client.create(self._create_params) if self._create_params else self.client.create()

    @staticmethod
    def _gone(e):
        m = str(e).lower()
        return ("sandbox" in m and "not found" in m) or "has been deleted" in m

    def _recover(self):
        try:
            self.client.delete(self.sandbox)
        except Exception:
            pass
        self.sandbox = self._create()
        for p in self._uploaded:
            self.sandbox.fs.upload_file(Path(p).read_bytes(), f"uploads/{Path(p).name}")
        self.recoveries += 1

    def _call(self, fn):
        """Run fn(sandbox). If the sandbox is gone, rebuild it and retry once."""
        try:
            return fn(self.sandbox)
        except Exception as e:
            if not self._gone(e):
                raise
            self._recover()
            return fn(self.sandbox)

    @staticmethod
    def _safe(path):
        p = posixpath.normpath(path)
        if p.startswith("/") or p == ".." or p.startswith("../"):
            raise PermissionError(f"path escapes workspace: {path}")
        return p

    def _note(self, before):
        return RECOVERED_NOTE if self.recoveries > before else ""

    def run(self, command):
        def go(sb):
            try:
                return sb.process.exec(command, timeout=self.timeout)
            except TypeError:  # an SDK version without a timeout argument
                return sb.process.exec(command)
        before = self.recoveries
        try:
            r = self._call(go)
            code = getattr(r, "exit_code", "?")
            out = f"exit_code={code}\n--- output ---\n{r.result}"
        except Exception as e:  # timeouts and API errors go back to the model as text
            out = f"exit_code=-1\nerror: {e}"
        out = out if len(out) <= MAX_OUT else out[:MAX_OUT] + "\n...[truncated]"
        return out + self._note(before)

    def write_file(self, path, content):
        before = self.recoveries
        self._call(lambda sb: sb.fs.upload_file(content.encode(), self._safe(path)))
        return f"wrote {len(content)} chars to {path}" + self._note(before)

    def read_file(self, path, start_line=None, end_line=None):
        before = self.recoveries
        try:
            data = self._call(lambda sb: sb.fs.download_file(self._safe(path)))
        except PermissionError:
            raise
        except Exception:
            return f"error: {path} not found" + self._note(before)
        text = data.decode(errors="replace")
        if start_line is None and end_line is None:
            return text[:MAX_OUT] + self._note(before)
        lines = text.splitlines()
        total = len(lines)
        s = max(1, int(start_line or 1))
        e = min(total, int(end_line or total))
        if s > total:
            return f"error: start_line {s} exceeds file length ({total} lines)" + self._note(before)
        numbered = "\n".join(f"{i}: {lines[i - 1]}" for i in range(s, e + 1))
        out = f"[{path} lines {s}-{e} of {total}]\n" + numbered
        if len(out) > MAX_OUT:
            out = out[:MAX_OUT] + "\n...[truncated]"
        return out + self._note(before)

    def edit_file(self, path, target, replacement):
        before = self.recoveries
        try:
            data = self._call(lambda sb: sb.fs.download_file(self._safe(path)))
        except PermissionError:
            raise
        except Exception:
            return f"error: {path} not found" + self._note(before)
        text = data.decode(errors="replace")
        count = text.count(target)
        if count == 0:
            return f"error: target text not found in {path}" + self._note(before)
        if count > 1:
            return f"error: target text appears {count} times in {path}; provide more context to make it unique" + self._note(before)
        updated = text.replace(target, replacement, 1)
        self._call(lambda sb: sb.fs.upload_file(updated.encode(), self._safe(path)))
        return f"edited {path}" + self._note(before)

    def list_dir(self, path="."):
        safe_path = self._safe(path)
        cmd = f"ls -la {shlex.quote(safe_path)}"
        return self.run(cmd)

    def grep(self, pattern, path="."):
        safe_path = self._safe(path)
        cmd = f"grep -rnE {shlex.quote(pattern)} {shlex.quote(safe_path)} 2>/dev/null | head -n 200"
        return self.run(cmd)

    def upload(self, local_path):
        """Upload a local file into the remote sandbox at uploads/<name>. Returns that path."""
        src = Path(local_path)
        if not src.is_file():
            raise FileNotFoundError(local_path)
        rel = f"uploads/{src.name}"
        self._call(lambda sb: sb.fs.upload_file(src.read_bytes(), rel))
        if str(src) not in self._uploaded:
            self._uploaded.append(str(src))
        return rel

    def download(self, path, dest_dir):
        """Fetch a file from the remote sandbox into dest_dir on your machine. Returns the new path."""
        try:
            data = self._call(lambda sb: sb.fs.download_file(self._safe(path)))
        except PermissionError:
            raise
        except Exception:
            raise FileNotFoundError(path)
        if isinstance(data, str):
            data = data.encode()
        Path(dest_dir).mkdir(parents=True, exist_ok=True)
        out = Path(dest_dir) / posixpath.basename(path)
        out.write_bytes(data)  # bytes, so binary files survive
        return out

    def list_files(self, folder="outputs"):
        """Return {relative_path: (size, mtime)} for every file under folder in the remote sandbox."""
        safe_folder = self._safe(folder)
        cmd = (
            f"python3 -c \"import os; root={safe_folder!r}; "
            "print('\\n'.join(f'{os.path.join(d,f)}\\t{os.stat(os.path.join(d,f)).st_size}\\t{os.stat(os.path.join(d,f)).st_mtime}' "
            "for d,_,fs in os.walk(root) for f in fs)) if os.path.isdir(root) else ''\" 2>/dev/null "
            f"|| find {shlex.quote(safe_folder)} -type f -printf '%p\\t%s\\t%T@\\n' 2>/dev/null"
        )

        def go(sb):
            try:
                return sb.process.exec(cmd, timeout=self.timeout)
            except TypeError:  # an SDK version without a timeout argument
                return sb.process.exec(cmd)
        files = {}
        for line in (self._call(go).result or "").splitlines():
            parts = line.split("\t")
            if len(parts) == 3:
                files[parts[0]] = (parts[1], parts[2])
        return files

    def close(self):
        self.client.delete(self.sandbox)  # always clean up, or it keeps running and billing
