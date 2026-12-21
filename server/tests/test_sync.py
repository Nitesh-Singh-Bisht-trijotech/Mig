"""Tests for automatic delivery of files from the sandbox's outputs/ folder."""
import io, json, tarfile
from types import SimpleNamespace as NS
import pytest
from api.db import save_file_blobs
from core.qa import parse_args, sync_outputs
from sandboxes import DaytonaSandbox, Sandbox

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


def _make_tar_gz(entries):
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        for name, data, kind in entries:
            info = tarfile.TarInfo(name=name)
            if kind == "symlink":
                info.type = tarfile.SYMTYPE
                info.linkname = "/etc/passwd"
                tf.addfile(info)
            else:
                info.size = len(data)
                tf.addfile(info, io.BytesIO(data))
    return buf.getvalue()


def test_daytona_download_batch_packs_and_extracts_once(tmp_path):
    files = {
        "outputs/a.json": b'{"a":1}',
        "outputs/dim/b.json": b"\x00\xff\x01",
        "outputs/dim/c.json": b'{"c":3}',
        "outputs/vw/d.json": b'{"d":4}',
    }
    uploaded, cmds, downloads = {}, [], []

    def fake_exec(cmd, timeout=None):
        cmds.append(cmd)
        if "tarfile.open" in cmd:
            manifest_name = next(k for k in uploaded if k.startswith(".sync_manifest_"))
            rels = json.loads(uploaded[manifest_name].decode("utf-8"))
            bundle = _make_tar_gz([(r, files[f"outputs/{r}"], "file") for r in rels])
            bundle_name = manifest_name.replace("manifest", "bundle").replace(".json", ".tar.gz")
            uploaded[bundle_name] = bundle
            return NS(exit_code=0, result=json.dumps({"packed": len(rels)}))
        # cleanup command
        for k in list(uploaded):
            if k.startswith(".sync_"):
                uploaded.pop(k, None)
        return NS(exit_code=0, result="")

    def fake_download(p):
        downloads.append(p)
        return uploaded[p]

    sb = DaytonaSandbox(client=NS(
        create=lambda *a: NS(
            process=NS(exec=fake_exec),
            fs=NS(upload_file=lambda data, p: uploaded.__setitem__(p, data), download_file=fake_download),
        ),
        delete=lambda s: None,
    ))
    saved = sb.download_batch(list(files.keys()), tmp_path / "dl", base_folder="outputs")
    assert set(saved.keys()) == set(files.keys())
    assert len(downloads) == 1 and downloads[0].endswith(".tar.gz")
    assert not any(k.startswith(".sync_") for k in uploaded)  # temp files cleaned up
    for sp, local_path in saved.items():
        assert local_path.read_bytes() == files[sp]


def test_daytona_download_batch_rejects_unsafe_tar_members(tmp_path):
    uploaded = {}

    def fake_exec(cmd, timeout=None):
        if "tarfile.open" in cmd:
            manifest_name = next(k for k in uploaded if k.startswith(".sync_manifest_"))
            bundle_name = manifest_name.replace("manifest", "bundle").replace(".json", ".tar.gz")
            uploaded[bundle_name] = _make_tar_gz([
                ("ok/a.json", b"good", "file"),
                ("ok/b.json", b"good2", "file"),
                ("ok/c.json", b"good3", "file"),
                ("ok/d.json", b"good4", "file"),
                ("../evil.txt", b"bad", "file"),
                ("/abs.txt", b"bad", "file"),
                ("ok/link.json", b"", "symlink"),
                ("unrequested.json", b"bad", "file"),
            ])
            return NS(exit_code=0, result='{"packed": 4}')
        uploaded.clear()
        return NS(exit_code=0, result="")

    sb = DaytonaSandbox(client=NS(
        create=lambda *a: NS(
            process=NS(exec=fake_exec),
            fs=NS(upload_file=lambda data, p: uploaded.__setitem__(p, data), download_file=lambda p: uploaded[p]),
        ),
        delete=lambda s: None,
    ))
    paths = [f"outputs/ok/{n}.json" for n in ("a", "b", "c", "d")]
    saved = sb.download_batch(paths, tmp_path / "dl", base_folder="outputs")
    assert set(saved.keys()) == set(paths)
    assert not (tmp_path / "evil.txt").exists()
    assert not (tmp_path / "dl" / "unrequested.json").exists()
    assert not (tmp_path / "dl" / "ok" / "link.json").exists()


def test_daytona_download_batch_small_list_uses_direct_download(tmp_path):
    files = {"outputs/a.txt": b"1", "outputs/sub/b.txt": b"2"}
    downloads = []
    sb = DaytonaSandbox(client=NS(
        create=lambda *a: NS(
            process=NS(exec=lambda *a, **k: pytest.fail("exec should not be called for <=3 files")),
            fs=NS(upload_file=lambda *a: None, download_file=lambda p: (downloads.append(p), files[p])[1]),
        ),
        delete=lambda s: None,
    ))
    saved = sb.download_batch(list(files.keys()), tmp_path / "dl", base_folder="outputs")
    assert set(saved.keys()) == set(files.keys())
    assert downloads == list(files.keys())
    assert (tmp_path / "dl" / "sub" / "b.txt").read_bytes() == b"2"


def test_daytona_download_batch_cleans_up_on_exec_failure(tmp_path):
    uploaded, cleaned = {}, False

    def fake_exec(cmd, timeout=None):
        nonlocal cleaned
        if "tarfile.open" in cmd:
            return NS(exit_code=1, result="disk full")
        cleaned = True
        uploaded.clear()
        return NS(exit_code=0, result="")

    sb = DaytonaSandbox(client=NS(
        create=lambda *a: NS(
            process=NS(exec=fake_exec),
            fs=NS(upload_file=lambda data, p: uploaded.__setitem__(p, data), download_file=lambda p: b""),
        ),
        delete=lambda s: None,
    ))
    with pytest.raises(RuntimeError, match="batch archive failed"):
        sb.download_batch([f"outputs/{i}.json" for i in range(5)], tmp_path / "dl")
    assert cleaned


def test_sync_outputs_uses_batch_and_reports_status(tmp_path):
    listing = {f"outputs/d/f{i}.json": (10, float(i)) for i in range(5)}
    batch_calls, statuses = [], []

    def batch(paths, dest, base_folder="outputs"):
        batch_calls.append((list(paths), base_folder))
        out = {}
        for p in paths:
            if p.endswith("f4.json"):
                continue  # simulate one missing file
            target = dest / p.removeprefix("outputs/")
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text("ok")
            out[p] = target
        return out

    sb = NS(list_files=lambda f: listing, download_batch=batch, download=lambda *a: pytest.fail("should batch"))
    seen = {}
    saved = sync_outputs(sb, tmp_path / "dl", seen, quiet, on_status=statuses.append)
    assert len(batch_calls) == 1
    assert len(saved) == 4
    assert len(seen) == 4 and "outputs/d/f4.json" not in seen
    assert statuses == ["Syncing 5 output files..."]


def test_sync_outputs_falls_back_per_file_even_for_large_batch(tmp_path):
    listing = {f"outputs/f{i}.json": (5, float(i)) for i in range(25)}
    per_file, msgs = [], []

    def bad_batch(paths, dest, base_folder="outputs"):
        raise RuntimeError("tar unavailable")

    def dl(path, dest_dir):
        per_file.append(path)
        dest_dir.mkdir(parents=True, exist_ok=True)
        out = dest_dir / path.split("/")[-1]
        out.write_bytes(b"data")
        return out

    sb = NS(list_files=lambda f: listing, download_batch=bad_batch, download=dl)
    seen = {}
    saved = sync_outputs(sb, tmp_path / "dl", seen, msgs.append)
    assert len(saved) == 25 and len(per_file) == 25 and len(seen) == 25
    assert any("falling back per file" in m for m in msgs)


def test_save_file_blobs_chunks_with_exec_many():
    calls = []
    db = NS(exec_many=lambda sql, rows: calls.append(list(rows)))
    items = [(f"f{i}.json", b"x" * 60, float(i)) for i in range(5)]
    save_file_blobs(db, "c1", "outputs", items, max_rows=3, max_bytes=1000)
    assert [len(c) for c in calls] == [3, 2]

    calls.clear()
    save_file_blobs(db, "c1", "outputs", items, max_rows=100, max_bytes=130)
    assert [len(c) for c in calls] == [2, 2, 1]


def test_save_file_blobs_falls_back_to_exec_for_mock_db():
    calls = []
    db = NS(exec=lambda sql, args: calls.append(args))
    items = [("a.json", b"abc", 1.0), ("b.json", b"de", 2.0)]
    save_file_blobs(db, "c1", "outputs", items)
    assert len(calls) == 2
    assert calls[0][2] == "a.json" and calls[0][4] == 3
    assert calls[1][2] == "b.json" and calls[1][4] == 2


def test_daytona_upload_batch_packs_extracts_and_cleans_up(tmp_path):
    import shlex, subprocess, sys
    root = tmp_path / "sb"
    root.mkdir()
    uploaded_archives = []

    def fake_exec(cmd, timeout=None):
        script = shlex.split(cmd)[2]
        r = subprocess.run([sys.executable, "-c", script], cwd=root, capture_output=True, text=True)
        return NS(exit_code=r.returncode, result=r.stdout + r.stderr)

    def fake_upload(data, p):
        uploaded_archives.append(p)
        (root / p).write_bytes(data)

    sb = DaytonaSandbox(client=NS(
        create=lambda *a: NS(
            process=NS(exec=fake_exec),
            fs=NS(upload_file=fake_upload, download_file=lambda p: b""),
        ),
        delete=lambda s: None,
    ))
    items = [
        ("00_manifest.json", b'{"ok":true}'),
        ("dimensions/DIM_A.json", b'{"dim":1}'),
        ("transformation_flows/TF_1.sql", b"\x00\xffSELECT 1;"),
    ]
    count = sb.upload_batch(items, base_folder="outputs")
    assert count == 3
    assert len(uploaded_archives) == 1 and uploaded_archives[0].endswith(".tar.gz")
    assert not list(root.glob(".restore_bundle_*"))
    assert (root / "outputs" / "00_manifest.json").read_bytes() == b'{"ok":true}'
    assert (root / "outputs" / "dimensions" / "DIM_A.json").read_bytes() == b'{"dim":1}'
    assert (root / "outputs" / "transformation_flows" / "TF_1.sql").read_bytes() == b"\x00\xffSELECT 1;"


@pytest.mark.parametrize("bad", ["../evil.txt", "/etc/passwd", "a/../../x", ""])
def test_daytona_upload_batch_rejects_escape_paths(bad):
    sb = DaytonaSandbox(client=NS(
        create=lambda *a: NS(
            process=NS(exec=lambda *a, **k: pytest.fail("should reject before exec")),
            fs=NS(upload_file=lambda *a: pytest.fail("should reject before upload"), download_file=lambda p: b""),
        ),
        delete=lambda s: None,
    ))
    with pytest.raises(PermissionError):
        sb.upload_batch([(bad, b"x")], base_folder="outputs")


def test_runner_restores_outputs_once_and_re_restores_on_recovery(monkeypatch):
    from api import runner as runner_mod
    blobs = [("00_manifest.json", b"{}"), ("dimensions/DIM_A.json", b"{}")]
    monkeypatch.setattr(runner_mod, "iter_file_blobs", lambda db, cid, kind: blobs if kind == "outputs" else [])

    upload_calls, events = [], []
    sb = NS(
        recoveries=0,
        upload_batch=lambda items, base_folder="outputs": (upload_calls.append(list(items)), len(items))[1],
        list_files=lambda folder="outputs": {f"{folder}/{rel}": (len(b), 123.0) for rel, b in blobs},
    )
    entry = runner_mod.Entry(sb)
    emit = lambda name, payload: events.append((name, payload))

    # First run on fresh sandbox restores and seeds entry.seen
    assert runner_mod._restore_outputs_if_needed(None, "c1", entry, emit) == 2
    assert len(upload_calls) == 1
    assert set(entry.seen.keys()) == {"outputs/00_manifest.json", "outputs/dimensions/DIM_A.json"}
    assert any("Restoring 2 existing output files" in p.get("text", "") for n, p in events if n == "status")

    # Second run on same live sandbox is a no-op
    assert runner_mod._restore_outputs_if_needed(None, "c1", entry, emit) == 0
    assert len(upload_calls) == 1

    # Simulated sandbox expiry/recovery triggers restore again and refreshes entry.seen
    sb.recoveries = 1
    entry.seen["outputs/stale.json"] = (1, 1.0)
    assert runner_mod._restore_outputs_if_needed(None, "c1", entry, emit) == 2
    assert len(upload_calls) == 2
    assert "outputs/stale.json" not in entry.seen
