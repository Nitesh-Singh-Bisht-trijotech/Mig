"""Daytona backend. Same interface as sandbox.Sandbox: run(), write_file(), read_file(), close().
If the remote sandbox expires or is deleted mid-session, it is recreated and your uploads are re-sent."""
import io, json, posixpath, secrets, shlex, tarfile
from pathlib import Path
from core import config

MAX_OUT = config.env_int("SANDBOX_MAX_OUT", 6000)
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

    def upload_batch(self, items, base_folder="outputs"):
        """Restore multiple (rel_path, content_bytes) pairs into base_folder via one tar.gz upload.
        Returns the number of files restored."""
        safe_base = self._safe(base_folder)
        validated = []
        for rel_path, content in items:
            raw = str(rel_path).replace("\\", "/")
            if not raw or raw.startswith("/") or "\x00" in raw:
                raise PermissionError(f"path escapes {base_folder}: {rel_path}")
            norm = posixpath.normpath(raw)
            if norm in ("", ".", "..") or norm.startswith("../") or norm.startswith("/"):
                raise PermissionError(f"path escapes {base_folder}: {rel_path}")
            if isinstance(content, str):
                content = content.encode("utf-8")
            validated.append((norm, bytes(content)))
        if not validated:
            return 0

        buf = io.BytesIO()
        with tarfile.open(fileobj=buf, mode="w:gz") as tf:
            for norm, data in validated:
                info = tarfile.TarInfo(name=norm)
                info.size = len(data)
                tf.addfile(info, io.BytesIO(data))
        archive_bytes = buf.getvalue()

        token = secrets.token_hex(6)
        bundle_name = f".restore_bundle_{token}.tar.gz"
        unpack_script = (
            "import json, os, posixpath, tarfile\n"
            f"base={safe_base!r}; bundle={bundle_name!r}\n"
            "base_abs = os.path.abspath(base)\n"
            "os.makedirs(base_abs, exist_ok=True)\n"
            "restored = 0\n"
            "try:\n"
            "    with tarfile.open(bundle, 'r:gz') as tf:\n"
            "        for m in tf.getmembers():\n"
            "            if not m.isfile():\n"
            "                continue\n"
            "            name = posixpath.normpath(m.name.replace('\\\\', '/'))\n"
            "            if name.startswith('/') or name in ('', '.', '..') or name.startswith('../'):\n"
            "                continue\n"
            "            dest = os.path.abspath(os.path.join(base_abs, name))\n"
            "            if dest != base_abs and not dest.startswith(base_abs + os.sep):\n"
            "                continue\n"
            "            src_f = tf.extractfile(m)\n"
            "            if src_f is None:\n"
            "                continue\n"
            "            os.makedirs(os.path.dirname(dest), exist_ok=True)\n"
            "            with open(dest, 'wb') as out_f:\n"
            "                out_f.write(src_f.read())\n"
            "            restored += 1\n"
            "    print(json.dumps({'restored': restored}))\n"
            "finally:\n"
            "    if os.path.exists(bundle):\n"
            "        os.remove(bundle)\n"
        )
        cmd = f"python3 -c {shlex.quote(unpack_script)}"

        def go(sb):
            try:
                sb.fs.upload_file(archive_bytes, bundle_name)
                try:
                    r = sb.process.exec(cmd, timeout=self.timeout)
                except TypeError:  # an SDK version without a timeout argument
                    r = sb.process.exec(cmd)
                if getattr(r, "exit_code", 0) != 0:
                    raise RuntimeError(f"restore archive failed: {getattr(r, 'result', '')[:300]}")
                return getattr(r, "result", "") or ""
            finally:
                cleanup = (
                    f"python3 -c \"import os; "
                    f"os.path.exists({bundle_name!r}) and os.remove({bundle_name!r})\""
                )
                try:
                    sb.process.exec(cleanup, timeout=15)
                except TypeError:
                    try:
                        sb.process.exec(cleanup)
                    except Exception:
                        pass
                except Exception:
                    pass

        out = self._call(go)
        try:
            for line in reversed(out.splitlines()):
                if line.strip().startswith("{"):
                    return int(json.loads(line).get("restored", len(validated)))
        except Exception:
            pass
        return len(validated)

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

    def download_batch(self, paths, dest_dir, base_folder="outputs"):
        """Fetch multiple files from base_folder in one tar.gz transfer. Returns {sandbox_path: local_Path}."""
        safe_base = self._safe(base_folder)
        validated = []
        for p in paths:
            sp = self._safe(p)
            rel = posixpath.relpath(sp, safe_base)
            if rel.startswith("..") or rel == ".":
                raise PermissionError(f"path escapes {base_folder}: {p}")
            validated.append((sp, rel))
        if not validated:
            return {}
        if len(validated) <= 3:
            out = {}
            for sp, rel in validated:
                try:
                    out[sp] = self.download(sp, Path(dest_dir) / Path(rel).parent)
                except FileNotFoundError:
                    continue
            return out

        token = secrets.token_hex(6)
        manifest_name = f".sync_manifest_{token}.json"
        bundle_name = f".sync_bundle_{token}.tar.gz"
        rels = [rel for _, rel in validated]
        rel_to_sp = {rel: sp for sp, rel in validated}

        pack_script = (
            "import json, os, tarfile\n"
            f"base={safe_base!r}; manifest={manifest_name!r}; bundle={bundle_name!r}\n"
            "try:\n"
            "    with open(manifest, 'r', encoding='utf-8') as f:\n"
            "        rels = json.load(f)\n"
            "    packed = 0\n"
            "    with tarfile.open(bundle, 'w:gz') as tf:\n"
            "        for rel in rels:\n"
            "            full = os.path.join(base, rel)\n"
            "            if os.path.isfile(full) and not os.path.islink(full):\n"
            "                tf.add(full, arcname=rel, recursive=False)\n"
            "                packed += 1\n"
            "    print(json.dumps({'packed': packed}))\n"
            "finally:\n"
            "    if os.path.exists(manifest):\n"
            "        os.remove(manifest)\n"
        )
        cmd = f"python3 -c {shlex.quote(pack_script)}"

        def go(sb):
            try:
                sb.fs.upload_file(json.dumps(rels).encode("utf-8"), manifest_name)
                try:
                    r = sb.process.exec(cmd, timeout=self.timeout)
                except TypeError:  # an SDK version without a timeout argument
                    r = sb.process.exec(cmd)
                if getattr(r, "exit_code", 0) != 0:
                    raise RuntimeError(f"batch archive failed: {getattr(r, 'result', '')[:300]}")
                return sb.fs.download_file(bundle_name)
            finally:
                cleanup = (
                    f"python3 -c \"import os; "
                    f"[os.remove(p) for p in ({manifest_name!r}, {bundle_name!r}) if os.path.exists(p)]\""
                )
                try:
                    sb.process.exec(cleanup, timeout=15)
                except TypeError:
                    try:
                        sb.process.exec(cleanup)
                    except Exception:
                        pass
                except Exception:
                    pass

        data = self._call(go)
        if isinstance(data, str):
            data = data.encode()

        dest_root = Path(dest_dir).resolve()
        dest_root.mkdir(parents=True, exist_ok=True)
        saved = {}
        with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tf:
            for member in tf.getmembers():
                if not member.isfile():
                    continue
                name = posixpath.normpath(member.name.replace("\\", "/"))
                if name.startswith("/") or name == ".." or name.startswith("../") or name not in rel_to_sp:
                    continue
                target = (dest_root / name).resolve()
                if target != dest_root and dest_root not in target.parents:
                    continue
                src_f = tf.extractfile(member)
                if src_f is None:
                    continue
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(src_f.read())
                saved[rel_to_sp[name]] = target
        return saved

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
