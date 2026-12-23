rule GitHub_CLI_Plaintext_OAuth_Token
{
    meta:
        description = "GitHub CLI hosts.yml that stores an OAuth token in plain text"
        author = "Tarell King"
        date = "2026-12-23"
        status = "experimental"
        reference = "https://1password.com/blog/security-incident-technical-analysis-nov-2026"
        note = "Exposure hunt, not a malware signature. Scan home directories. A match is a live credential, so do not collect the file or the matched string."

    strings:
        $host = "github.com:" ascii
        $token = /oauth_token:[ \t]*["']?gho_[A-Za-z0-9]{36}/ ascii

    condition:
        filesize < 64KB and all of them
}
