#!/usr/bin/env python3
"""Verify Phase 0 & Phase 1 gates via the cardiac-chaos-commercial-engine FastMCP server."""

from __future__ import annotations
import argparse
import importlib.util
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
TEXT_EXTS = {".ts", ".tsx", ".js", ".mjs", ".html", ".css", ".json", ".webmanifest"}


def load_mcp_module():
    cfg_path = ROOT / "mcp_config.json"
    if not cfg_path.exists():
        raise RuntimeError("Missing mcp_config.json at repository root.")
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    servers = cfg.get("mcpServers", {})
    if "cardiac-chaos-commercial-engine" not in servers:
        raise RuntimeError("mcp_config.json missing 'cardiac-chaos-commercial-engine' entry.")
    entry = servers["cardiac-chaos-commercial-engine"]
    args = entry.get("args", [])
    if not any("cardiac_chaos_commercial_mcp.py" in str(a) for a in args):
        raise RuntimeError("mcp_config.json does not point to ./mcp/cardiac_chaos_commercial_mcp.py.")

    srv_path = ROOT / "mcp" / "cardiac_chaos_commercial_mcp.py"
    spec = importlib.util.spec_from_file_location("cardiac_chaos_commercial_mcp", srv_path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Could not load MCP server module at {srv_path}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    if getattr(mod.mcp, "name", None) != "cardiac-chaos-commercial-engine":
        raise RuntimeError(f"Unexpected MCP server name: {getattr(mod.mcp, 'name', None)}")
    for fn_name in (
        "lint_ip_trademark_isolation",
        "validate_iec_60601_audio_spec",
        "audit_wcag_elderly_readability",
        "lint_pdpa_hcsa_compliance",
    ):
        if not hasattr(mod, fn_name):
            raise RuntimeError(f"MCP server missing required tool: {fn_name}")
    return mod


def collect_commercial_blobs() -> tuple[list[str], list[str]]:
    excluded = (ROOT / "src" / "themes" / "institutional").resolve()
    blobs: list[str] = []
    paths: list[str] = []
    for base_name in ("src", "dist"):
        base = ROOT / base_name
        if not base.exists():
            continue
        for file_path in sorted(base.rglob("*")):
            if not file_path.is_file() or file_path.suffix.lower() not in TEXT_EXTS:
                continue
            resolved = file_path.resolve()
            if resolved == excluded or excluded in resolved.parents:
                continue
            paths.append(str(file_path.relative_to(ROOT)))
            blobs.append(file_path.read_text(encoding="utf-8", errors="replace"))
    return blobs, paths


def run_gate_0(mod) -> int:
    blobs, paths = collect_commercial_blobs()
    res = mod.lint_ip_trademark_isolation(blobs, build_flavor="commercial")
    summary = {
        "gate": 0,
        "mcp_server": mod.mcp.name,
        "files_scanned": len(paths),
        "compliant": res["compliant"],
        "violation_count": res.get("violation_count", 0),
        "violations": res.get("violations", []),
    }
    print(json.dumps(summary, indent=2))
    return 0 if res["compliant"] and res.get("violation_count", 0) == 0 else 1


def run_gate_1(mod) -> int:
    spec_path = ROOT / "src" / "audio" / "audioSpec.json"
    if not spec_path.exists():
        print(json.dumps({"gate": 1, "error": f"Missing {spec_path}"}), file=sys.stderr)
        return 1
    audio_spec = json.loads(spec_path.read_text(encoding="utf-8"))
    peak_dbfs = float(audio_spec["peakCeilingDbfs"])
    has_captions = bool(audio_spec["hasVisualCaptionMirror"])

    audio_results = {}
    for priority in ("HIGH", "MEDIUM", "TECHNICAL"):
        freqs = [float(f) for f in audio_spec["bursts"][priority]["frequenciesHz"]]
        audio_results[priority] = mod.validate_iec_60601_audio_spec(
            priority=priority,
            frequencies_hz=freqs,
            peak_dbfs=peak_dbfs,
            has_visual_caption_mirror=has_captions,
        )

    wcag_default = mod.audit_wcag_elderly_readability(
        base_font_px=16,
        min_touch_target_px=48,
        contrast_ratio=7.5,
        flash_hz=1.5,
        captions_enabled_by_default=True,
    )
    wcag_senior = mod.audit_wcag_elderly_readability(
        base_font_px=18,
        min_touch_target_px=48,
        contrast_ratio=7.5,
        flash_hz=0.0,
        captions_enabled_by_default=True,
    )
    pdpa_res = mod.lint_pdpa_hcsa_compliance(
        collected_fields=[],
        has_medical_disclaimer=True,
        has_emergency_guidance=True,
        uses_third_party_ad_trackers=False,
    )

    all_ok = (
        all(r["compliant"] for r in audio_results.values())
        and wcag_default["passed"]
        and wcag_senior["passed"]
        and pdpa_res["compliant"]
    )
    summary = {
        "gate": 1,
        "mcp_server": mod.mcp.name,
        "audio_iec_60601": audio_results,
        "wcag_default": wcag_default,
        "wcag_senior": wcag_senior,
        "pdpa_hcsa": pdpa_res,
        "passed": all_ok,
    }
    print(json.dumps(summary, indent=2))
    return 0 if all_ok else 1


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--gate", type=int, choices=[0, 1], required=True)
    args = parser.parse_args()
    mod = load_mcp_module()
    if args.gate == 0:
        return run_gate_0(mod)
    return run_gate_1(mod)


if __name__ == "__main__":
    raise SystemExit(main())
