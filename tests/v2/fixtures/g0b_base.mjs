// Public phone snapshot from supplied base 44ec32b. Runtime routes stay owned by A14F.
export const PHONE_BASE = {
  "PHONE_APPS": [
    {
      "id": "maps",
      "title": {
        "vi": "Bản đồ",
        "en": "Map"
      },
      "icon": "map",
      "tint": "teal",
      "system": false
    },
    {
      "id": "quests",
      "title": {
        "vi": "Nhiệm vụ",
        "en": "Quests"
      },
      "icon": "flag",
      "tint": "accent",
      "system": false
    },
    {
      "id": "messages",
      "title": {
        "vi": "Tin nhắn",
        "en": "Messages"
      },
      "icon": "messages",
      "tint": "green",
      "system": false
    },
    {
      "id": "friends",
      "title": {
        "vi": "Bạn bè",
        "en": "Friends"
      },
      "icon": "friends",
      "tint": "sun",
      "system": false
    },
    {
      "id": "wallet",
      "title": {
        "vi": "Ví & cửa hàng",
        "en": "Wallet & shop"
      },
      "icon": "wallet",
      "tint": "sun",
      "system": false
    },
    {
      "id": "tour-stamps",
      "title": {
        "vi": "Sổ tem",
        "en": "Stamp book"
      },
      "icon": "stamp",
      "tint": "accent",
      "system": false
    },
    {
      "id": "talents",
      "title": {
        "vi": "Thiên phú",
        "en": "Talents"
      },
      "icon": "talent",
      "tint": "teal",
      "system": false
    },
    {
      "id": "club",
      "title": {
        "vi": "Hội",
        "en": "Club"
      },
      "icon": "club",
      "tint": "green",
      "system": false
    },
    {
      "id": "home",
      "title": {
        "vi": "Nhà",
        "en": "Home"
      },
      "icon": "home",
      "tint": "accent",
      "system": false
    },
    {
      "id": "quan",
      "title": {
        "vi": "Quán",
        "en": "Food stall"
      },
      "icon": "quan",
      "tint": "sun",
      "system": false
    },
    {
      "id": "activities",
      "title": {
        "vi": "Hoạt động",
        "en": "Activities"
      },
      "icon": "activities",
      "tint": "green",
      "system": false
    },
    {
      "id": "photo",
      "title": {
        "vi": "Máy ảnh",
        "en": "Camera"
      },
      "icon": "camera",
      "tint": "teal",
      "system": false
    },
    {
      "id": "settings",
      "title": {
        "vi": "Cài đặt",
        "en": "Settings"
      },
      "icon": "settings",
      "tint": "teal",
      "system": true
    },
    {
      "id": "guide",
      "title": {
        "vi": "Cẩm nang",
        "en": "Guide"
      },
      "icon": "guide",
      "tint": "accent",
      "system": true
    },
    {
      "id": "wardrobe",
      "title": {
        "vi": "Tủ đồ",
        "en": "Wardrobe"
      },
      "icon": "wardrobe",
      "tint": "teal",
      "system": false
    }
  ],
  "PHONE_REDIRECTS": {
    "maps": [
      "maps"
    ],
    "map": [
      "maps"
    ],
    "quests": [
      "quests"
    ],
    "story": [
      "quests",
      "tour"
    ],
    "resident-guide": [
      "quests",
      "resident"
    ],
    "messages": [
      "messages"
    ],
    "story-messages": [
      "messages",
      "story"
    ],
    "calls": [
      "messages",
      "calls"
    ],
    "contacts": [
      "friends",
      "contacts"
    ],
    "community": [
      "friends",
      "together"
    ],
    "resident-social": [
      "friends",
      "classmates"
    ],
    "groups": [
      "friends",
      "groups"
    ],
    "friends": [
      "friends"
    ],
    "wallet": [
      "wallet"
    ],
    "tour-stamps": [
      "tour-stamps"
    ],
    "talents": [
      "talents"
    ],
    "club": [
      "club"
    ],
    "home": [
      "home"
    ],
    "quan": [
      "quan"
    ],
    "activities": [
      "activities"
    ],
    "thu-vui": [
      "activities"
    ],
    "photo": [
      "photo"
    ],
    "settings": [
      "settings"
    ],
    "guide": [
      "guide"
    ],
    "wardrobe": [
      "wardrobe"
    ]
  },
  "PHONE_GROUPS": {
    "quests": [
      [
        "quests",
        "tour",
        "Chuyến làm quen",
        "City tour"
      ],
      [
        "resident-guide",
        "resident",
        "Cư dân mới",
        "New resident"
      ]
    ],
    "messages": [
      [
        "story-messages",
        "story",
        "Tin nhắn",
        "Messages"
      ],
      [
        "messages",
        "mail",
        "Thư quà",
        "Gift mail",
        false
      ],
      [
        "calls",
        "calls",
        "Cuộc gọi",
        "Calls",
        false
      ]
    ],
    "friends": [
      [
        "contacts",
        "contacts",
        "Danh bạ",
        "Contacts"
      ],
      [
        "community",
        "together",
        "Chơi cùng",
        "Together",
        false
      ],
      [
        "resident-social",
        "classmates",
        "Đồng khoá",
        "Classmates",
        false
      ],
      [
        "groups",
        "groups",
        "Nhóm",
        "Groups",
        false
      ]
    ]
  }
};
