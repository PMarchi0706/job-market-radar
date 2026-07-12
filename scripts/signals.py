"""Junior/senior and location-signal regex, adapted as standalone data from
JobDashboard's app/filtering.py (values copied, not imported -- this repo
has zero dependency on the private JobDashboard codebase).
"""

import re

SENIORITY_SIGNALS = [
    r"\bsenior\b",
    r"\bsr\.?\b",
    r"\bstaff\b",
    r"\bprincipal\b",
    r"\blead\b",
    r"\bdirector\b",
    r"\bmanager\b",
    r"\barchitect\b",
    r"\b([2-9]|10)\+\s*years\b",
    r"\bminimum of (2|3|4|5|6|7|8|9|10)\b",
    r"\bat least (2|3|4|5|6|7|8|9|10)\+?\s*years\b",
    r"\b(2|3|4|5|6|7|8|9)[\s-]*(to|-)[\s-]*\d+\+?\s*years\b",
]

JUNIOR_SIGNALS = [
    r"\bjunior\b",
    r"\bjr\.?\b",
    r"\bentry[\s-]?level\b",
    r"\bnew grad(uate)?\b",
    r"\bassociate\b",
    r"\b0[\s-]?2 years\b",
    r"\b1[\s-]?2 years\b",
    r"\bgraduate\b",
    r"\bintern\b",
    r"\bno (prior )?experience (required|necessary)\b",
    r"\bwill train\b",
    r"\btraining provided\b",
    r"\bon[\s-]the[\s-]job training\b",
    r"\bhelp[\s-]?desk\b",
    r"\bservice desk\b",
    r"\bdesktop support\b",
    r"\btechnical support\b",
    r"\bcomputer support\b",
    r"\bit support\b",
    r"\bcomputer technician\b",
    r"\bit technician\b",
]


def _compile_combined(patterns: list[str]) -> re.Pattern:
    return re.compile("|".join(f"(?:{p})" for p in patterns), re.IGNORECASE)


SENIORITY_PATTERN = _compile_combined(SENIORITY_SIGNALS)
JUNIOR_PATTERN = _compile_combined(JUNIOR_SIGNALS)

SOCAL_PATTERN = re.compile(
    r"los angeles|hawthorne|el segundo|culver city|santa monica|burbank|pasadena|"
    r"long beach|irvine|anaheim|torrance|manhattan beach|redondo beach|glendale|"
    r"orange county|southern california|\bsocal\b|\bla,?\s*ca\b",
    re.IGNORECASE,
)


def classify_seniority(title: str, description: str) -> str:
    """Return 'junior', 'senior', or 'unclassified' -- title signal takes
    priority over description signal (matches JobDashboard's scoring logic:
    a title match is a stronger signal than a passing mention in the body).
    """
    title = title or ""
    description = description or ""

    is_junior = bool(JUNIOR_PATTERN.search(title)) or bool(JUNIOR_PATTERN.search(description))
    is_senior = bool(SENIORITY_PATTERN.search(title)) or bool(SENIORITY_PATTERN.search(description))

    if is_junior and not is_senior:
        return "junior"
    if is_senior and not is_junior:
        return "senior"
    if is_junior and is_senior:
        # Both signals present (e.g. "help desk" + "3+ years") -- title wins if it alone matches
        if JUNIOR_PATTERN.search(title) and not SENIORITY_PATTERN.search(title):
            return "junior"
        if SENIORITY_PATTERN.search(title) and not JUNIOR_PATTERN.search(title):
            return "senior"
        return "unclassified"
    return "unclassified"


def is_socal(location: str) -> bool:
    return bool(SOCAL_PATTERN.search(location or ""))
