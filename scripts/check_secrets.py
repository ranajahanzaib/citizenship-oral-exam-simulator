"""Check repository files for common credential formats without printing values."""
import argparse
import math
import re
import subprocess
from collections import Counter
from pathlib import Path

PATTERNS = {
    "private key": rb"-----BEGIN (?:RSA |EC |OPENSSH |DSA |ENCRYPTED )?PRIVATE KEY-----",
    "GitHub token": rb"(?:gh[pousr]_[A-Za-z0-9_]{30,}|github_pat_[A-Za-z0-9_]{30,})",
    "AWS access key": rb"(?:AKIA|ASIA)[A-Z0-9]{16}",
    "Google API key": rb"AIza[0-9A-Za-z_-]{35}",
    "Slack token": rb"xox[baprs]-[A-Za-z0-9-]{20,}",
    "Service token": rb"sk-(?:proj-|live_|test_)?[A-Za-z0-9_-]{24,}",
}
ASSIGNMENT = re.compile(
    rb"""(?i)(?:api[_-]?key|client[_-]?secret|access[_-]?token|password)\s*[:=]\s*["']([^"'\r\n]{12,})["']"""
)

def entropy(value):
    counts = Counter(value)
    return -sum((n / len(value)) * math.log2(n / len(value)) for n in counts.values())

def findings(data):
    for label, pattern in PATTERNS.items():
        for match in re.finditer(pattern, data):
            yield label, data.count(b"\n", 0, match.start()) + 1
    for match in ASSIGNMENT.finditer(data):
        value = match.group(1)
        if entropy(value) >= 3.5 and not value.startswith((b"https://", b"http://")):
            yield "Credential assignment", data.count(b"\n", 0, match.start()) + 1

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--history", action="store_true", help="Also scan reachable Git blobs")
    args = parser.parse_args()
    paths = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"]
    ).split(b"\0")
    count = 0
    for name in sorted(set(paths)):
        if not name:
            continue
        path = Path(name.decode())
        if not path.is_file():
            continue
        for label, line in findings(path.read_bytes()):
            print(f"{path}:{line}: {label} (value redacted)")
            count += 1
    if args.history:
        objects = subprocess.check_output(["git", "rev-list", "--objects", "--all"]).splitlines()
        for item in objects:
            oid = item.split(b" ", 1)[0].decode()
            kind = subprocess.check_output(["git", "cat-file", "-t", oid]).strip()
            if kind != b"blob":
                continue
            data = subprocess.check_output(["git", "cat-file", "blob", oid])
            for label, line in findings(data):
                print(f"Git blob {oid}:{line}: {label} (value redacted)")
                count += 1
    print(f"Credential scan: {count} findings")
    return bool(count)

if __name__ == "__main__":
    raise SystemExit(main())
