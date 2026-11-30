from urllib.parse import urlparse

PLATFORMS = (
    {
        "id": "youtube",
        "label": "YouTube",
        "hosts": ("youtube.com", "youtu.be", "youtube-nocookie.com"),
        "login": False,
        "note": "Public videos work from a normal connection.",
    },
    {
        "id": "instagram",
        "label": "Instagram",
        "hosts": ("instagram.com", "instagr.am"),
        "login": True,
        "note": "Reels and posts need a signed-in session.",
    },
    {
        "id": "x",
        "label": "X / Twitter",
        "hosts": ("twitter.com", "x.com", "t.co"),
        "login": True,
        "note": "Video posts need cookies for most accounts.",
    },
    {
        "id": "tiktok",
        "label": "TikTok",
        "hosts": ("tiktok.com",),
        "login": False,
        "note": "Public posts usually work without login.",
    },
    {
        "id": "facebook",
        "label": "Facebook",
        "hosts": ("facebook.com", "fb.watch"),
        "login": True,
        "note": "Public reels often work, private ones never.",
    },
    {
        "id": "reddit",
        "label": "Reddit",
        "hosts": ("reddit.com", "redd.it"),
        "login": False,
        "note": "Direct post links include video and audio.",
    },
    {
        "id": "vimeo",
        "label": "Vimeo",
        "hosts": ("vimeo.com",),
        "login": False,
        "note": "Most videos are public.",
    },
    {
        "id": "twitch",
        "label": "Twitch",
        "hosts": ("twitch.tv",),
        "login": False,
        "note": "Clips work, live streams are partial.",
    },
    {
        "id": "soundcloud",
        "label": "SoundCloud",
        "hosts": ("soundcloud.com", "snd.sc"),
        "login": False,
        "note": "Audio only, MP3 output.",
    },
    {
        "id": "dailymotion",
        "label": "Dailymotion",
        "hosts": ("dailymotion.com", "dai.ly"),
        "login": False,
        "note": "Public videos work.",
    },
)


def detect_platform(url: str) -> dict | None:
    host = (urlparse(url or "").hostname or "").lower()
    if not host:
        return None
    for platform in PLATFORMS:
        for candidate in platform["hosts"]:
            if host == candidate or host.endswith("." + candidate):
                return platform
    return None
