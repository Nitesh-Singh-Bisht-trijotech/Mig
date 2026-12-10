"""Tests for getting files out of the sandbox."""
from types import SimpleNamespace as NS
import pytest
from qa import handle_download, parse_args
from sandbox import Sandbox
from sandbox_daytona import DaytonaSandbox


def fake_daytona(files):
    def download(p):
        if p not in files: raise FileNotFoundError(p)
        return files[p]
    sb = NS(process=NS(exec=lambda *a, **k: NS(exit_code=0, result="")), fs=NS(download_file=download, upload_file=lambda *a: None))
    return DaytonaSandbox(client=NS(create=lambda *a: sb, delete=lambda s: None))


def test_local_download_copies_file(tmp_path):
    sb = Sandbox(tmp_path / "ws", backend="local")
    sb.write_file("result.txt", "report")
    out = sb.download("result.txt", tmp_path / "dl")
    assert out.read_text() == "report"


def test_daytona_download_keeps_binary_bytes(tmp_path):
    sb = fake_daytona({"out/data.bin": b"\x00\xff\x10"})
    out = sb.download("out/data.bin", tmp_path / "dl")
    assert out.name == "data.bin" and out.read_bytes() == b"\x00\xff\x10"


def test_download_blocks_paths_outside_workspace(tmp_path):
    with pytest.raises(PermissionError):
        fake_daytona({}).download("../secret", tmp_path)
    with pytest.raises(PermissionError):
        Sandbox(tmp_path / "ws", backend="local").download("../x", tmp_path)


def test_download_command_messages(tmp_path):
    sb = fake_daytona({"result.txt": b"hi"})
    assert "Saved to" in handle_download(sb, "/download result.txt", tmp_path)
    assert "Not found" in handle_download(sb, "/download nope.txt", tmp_path)
    assert "Usage" in handle_download(sb, "/download", tmp_path)
    assert "Not allowed" in handle_download(sb, "/download /etc/passwd", tmp_path)


def test_download_dir_default(monkeypatch):
    monkeypatch.delenv("DOWNLOAD_DIR", raising=False)
    assert parse_args([]).download_dir == "downloads"
