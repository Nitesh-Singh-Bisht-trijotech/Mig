"""Tests DaytonaSandbox against a fake Daytona client (no account needed)."""
from types import SimpleNamespace as NS
import pytest
from sandbox_daytona import DaytonaSandbox


class FakeSandbox:
    def __init__(self):
        self.files, self.cmds = {}, []
        self.process = NS(exec=self._exec)
        self.fs = NS(upload_file=lambda data, p: self.files.__setitem__(p, data),
                     download_file=self._download)
    def _exec(self, cmd, timeout=None):
        self.cmds.append((cmd, timeout))
        if cmd == "boom": raise TimeoutError("timed out")
        return NS(exit_code=0, result=f"ran: {cmd}")
    def _download(self, p):
        if p not in self.files: raise FileNotFoundError(p)
        return self.files[p]


class FakeClient:
    def __init__(self): self.sb, self.deleted = FakeSandbox(), False
    def create(self, *a): return self.sb
    def delete(self, sb): self.deleted = sb is self.sb


@pytest.fixture
def ds(): return DaytonaSandbox(timeout=7, client=FakeClient())


def test_run_returns_exit_code_and_output_and_passes_timeout(ds):
    out = ds.run("echo hi")
    assert "exit_code=0" in out and "ran: echo hi" in out
    assert ds.sandbox.cmds[0] == ("echo hi", 7)


def test_exec_errors_returned_as_text(ds):
    assert "timed out" in ds.run("boom")


def test_write_read_roundtrip(ds):
    ds.write_file("src/a.py", "print(1)")
    assert ds.read_file("src/a.py") == "print(1)"
    assert "not found" in ds.read_file("missing.txt")


@pytest.mark.parametrize("bad", ["../x", "/etc/passwd", "a/../../x"])
def test_path_escape_blocked(ds, bad):
    with pytest.raises(PermissionError):
        ds.write_file(bad, "x")


def test_close_deletes_sandbox(ds):
    ds.close()
    assert ds.client.deleted


def test_upload_sends_bytes_to_uploads_folder(ds, tmp_path):
    f = tmp_path / "report.txt"; f.write_bytes(b"data")
    assert ds.upload(f) == "uploads/report.txt"
    assert ds.sandbox.files["uploads/report.txt"] == b"data"


def test_exec_without_timeout_argument_still_works():
    c = FakeClient()
    c.sb.process = NS(exec=lambda cmd: NS(exit_code=0, result="ok"))
    assert "ok" in DaytonaSandbox(client=c).run("echo hi")


class GoneSandbox(FakeSandbox):
    """A sandbox Daytona has already deleted: every call fails the way the real error did."""
    def __init__(self):
        super().__init__()
        gone = lambda *a, **k: (_ for _ in ()).throw(RuntimeError("not found: sandbox abc not found (it has been deleted)"))
        self.process = NS(exec=gone)
        self.fs = NS(upload_file=gone, download_file=gone)


class MultiClient:
    def __init__(self):
        self.first, self.fresh, self.created, self.deleted = GoneSandbox(), FakeSandbox(), 0, []
    def create(self, *a):
        self.created += 1
        return self.first if self.created == 1 else self.fresh
    def delete(self, sb): self.deleted.append(sb)


def test_expired_sandbox_is_recreated_and_uploads_restored(tmp_path):
    c = MultiClient()
    ds = DaytonaSandbox(client=c)
    c.first.fs.upload_file = lambda data, p: None          # the upload itself still worked at first
    f = tmp_path / "data.txt"; f.write_bytes(b"abc")
    ds.upload(f)
    out = ds.run("echo hi")                                 # the sandbox has since been deleted
    assert "ran: echo hi" in out and "had expired" in out
    assert c.created == 2 and c.fresh.files["uploads/data.txt"] == b"abc"


def test_write_file_recovers_too():
    c = MultiClient(); ds = DaytonaSandbox(client=c)
    assert "had expired" in ds.write_file("out.txt", "x")
    assert c.fresh.files["out.txt"] == b"x"


def test_other_errors_do_not_trigger_recovery():
    c = MultiClient(); c.first.process = NS(exec=lambda *a, **k: (_ for _ in ()).throw(RuntimeError("boom")))
    ds = DaytonaSandbox(client=c)
    assert "boom" in ds.run("x") and c.created == 1
