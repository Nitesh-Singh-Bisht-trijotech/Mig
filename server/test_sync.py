"""Tests for automatic delivery of files from the sandbox's outputs/ folder."""
from types import SimpleNamespace as NS
import pytest
from qa import parse_args, sync_outputs
from sandbox import Sandbox
from sandbox_daytona import DaytonaSandbox

quiet = lambda *_: None


def test_local_sync_copies_new_files_once_and_again_when_changed(tmp_path):
    sb = Sandbox(tmp_path / "ws", backend="local")
    dl, seen = tmp_path / "dl", {}
    sb.write_file("outputs/report.txt", "v1")
    sb.write_file("outputs/sub/a.csv", "x,y")
    sb.write_file("notes.txt", "not an output")
    assert len(sync_outputs(sb, dl, seen, quiet)) == 2
    assert (dl / "report.txt").read_text() == "v1" and (dl / "sub" / "a.csv").exists()
    assert not (dl / "notes.txt").exists()
    assert sync_outputs(sb, dl, seen, quiet) == []                 # nothing new
    sb.write_file("outputs/report.txt", "version two")             # changed
    assert len(sync_outputs(sb, dl, seen, quiet)) == 1
    assert (dl / "report.txt").read_text() == "version two"


def test_missing_outputs_folder_is_fine(tmp_path):
    assert sync_outputs(Sandbox(tmp_path / "ws", backend="local"), tmp_path / "dl", {}, quiet) == []


def fake_daytona(listing, files):
    sb = NS(process=NS(exec=lambda *a, **k: NS(exit_code=0, result=listing)),
            fs=NS(download_file=lambda p: files[p], upload_file=lambda *a: None))
    return DaytonaSandbox(client=NS(create=lambda *a: sb, delete=lambda s: None))


def test_daytona_listing_is_parsed_and_files_downloaded(tmp_path):
    listing = "outputs/book.xlsx\t100\t1700000000.5\noutputs/s/a.csv\t5\t1700000001.0\n"
    sb = fake_daytona(listing, {"outputs/book.xlsx": b"\x00\x01", "outputs/s/a.csv": b"a,b"})
    assert set(sb.list_files()) == {"outputs/book.xlsx", "outputs/s/a.csv"}
    sync_outputs(sb, tmp_path / "dl", {}, quiet)
    assert (tmp_path / "dl" / "book.xlsx").read_bytes() == b"\x00\x01"
    assert (tmp_path / "dl" / "s" / "a.csv").read_bytes() == b"a,b"


def test_daytona_missing_folder_gives_empty_listing():
    assert fake_daytona("", {}).list_files() == {}


def test_sync_problem_never_raises(tmp_path):
    broken = NS(list_files=lambda f: (_ for _ in ()).throw(RuntimeError("boom")))
    msgs = []
    assert sync_outputs(broken, tmp_path, {}, msgs.append) == [] and "boom" in msgs[0]


def test_auto_download_flag(monkeypatch):
    monkeypatch.delenv("AUTO_DOWNLOAD", raising=False)
    assert parse_args([]).auto_download is True
    assert parse_args(["--no-auto-download"]).auto_download is False
    monkeypatch.setenv("AUTO_DOWNLOAD", "false")
    assert parse_args([]).auto_download is False
