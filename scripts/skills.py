"""Curated skill/technology keyword taxonomy for extracting signals from job
posting descriptions. Unlike JobDashboard's filtering.py (which merges many
patterns into one alternation regex because it re-scores jobs on every live
page load), this is a one-time offline export over ~1700 postings, so each
skill label gets its own compiled pattern -- simpler, and lets a match be
attributed to a specific skill without extra named-group bookkeeping.
"""

import re

# Category -> {display_label: regex_pattern}. Patterns are matched
# case-insensitively against the full posting description. Word-boundary
# (\b) is used by default; symbol-bearing terms (C++, .NET, C#) need manual
# boundary handling since \b doesn't work around non-word characters.
SKILL_TAXONOMY: dict[str, dict[str, str]] = {
    "language": {
        "Python": r"\bpython\b",
        "Java": r"\bjava\b(?!\s*script)",
        "JavaScript": r"\bjavascript\b|\bjs\b",
        "TypeScript": r"\btypescript\b",
        "SQL": r"\bsql\b",
        "C++": r"c\+\+",
        "C#": r"c#",
        "Go": r"\bgolang\b|\bgo\b(?=\s*(programming|language|developer))",
        "Ruby": r"\bruby\b",
        "PHP": r"\bphp\b",
        "Swift": r"\bswift\b",
        "Kotlin": r"\bkotlin\b",
        "Bash/Shell": r"\bbash\b|\bshell script",
        "PowerShell": r"\bpowershell\b",
    },
    "cloud": {
        "AWS": r"\baws\b|\bamazon web services\b",
        "Azure": r"\bazure\b",
        "GCP": r"\bgcp\b|\bgoogle cloud\b",
    },
    "framework_tool": {
        "React": r"\breact(\.js)?\b",
        "Node.js": r"\bnode(\.js)?\b",
        "Angular": r"\bangular(js)?\b",
        "Vue": r"\bvue(\.js)?\b",
        "Django": r"\bdjango\b",
        "Flask": r"\bflask\b",
        ".NET": r"\.net\b",
        "Docker": r"\bdocker\b",
        "Kubernetes": r"\bkubernetes\b|\bk8s\b",
        "Git": r"\bgit\b(?!hub|lab)",
        "Linux": r"\blinux\b",
        "Windows Server": r"\bwindows server\b",
    },
    "database": {
        "MySQL": r"\bmysql\b",
        "PostgreSQL": r"\bpostgres(ql)?\b",
        "MongoDB": r"\bmongodb\b",
        "SQL Server": r"\bsql server\b|\bmssql\b",
        "Oracle": r"\boracle\b",
    },
    "certification": {
        "CompTIA A+": r"\bcomptia\s*a\+|\ba\+\s*certif",
        "CompTIA Network+": r"\bnetwork\+",
        "CompTIA Security+": r"\bsecurity\+",
        "CCNA": r"\bccna\b",
        "AWS Certified": r"\baws certified\b",
        "ITIL": r"\bitil\b",
        "MCSA/MCSE": r"\bmcsa\b|\bmcse\b",
    },
    "it_support": {
        "Help Desk": r"\bhelp[\s-]?desk\b",
        "Service Desk": r"\bservice desk\b",
        "Desktop Support": r"\bdesktop support\b",
        "Technical Support": r"\btechnical support\b",
        "Ticketing System": r"\bticketing system\b",
        "Active Directory": r"\bactive directory\b",
        "ServiceNow": r"\bservicenow\b",
        "Remote Desktop Support": r"\bremote (desktop )?support\b",
        "MDM": r"\bmdm\b|\bmobile device management\b",
        "Networking": r"\bnetworking\b|\btcp/ip\b",
    },
}


def _compile(patterns: dict[str, str]) -> list[tuple[str, re.Pattern]]:
    return [(label, re.compile(pattern, re.IGNORECASE)) for label, pattern in patterns.items()]


COMPILED_TAXONOMY: dict[str, list[tuple[str, re.Pattern]]] = {
    category: _compile(patterns) for category, patterns in SKILL_TAXONOMY.items()
}


def extract_skills(description: str) -> dict[str, list[str]]:
    """Return {category: [matched skill labels]} for a single job description."""
    text = description or ""
    result: dict[str, list[str]] = {}
    for category, compiled in COMPILED_TAXONOMY.items():
        matches = [label for label, pattern in compiled if pattern.search(text)]
        if matches:
            result[category] = matches
    return result
