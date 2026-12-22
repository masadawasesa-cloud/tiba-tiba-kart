window.SPRITE_MANIFESTS = window.SPRITE_MANIFESTS || {};
window.SPRITE_MANIFESTS["ziko"] = {
  "character_id": "ziko",
  "image": "./assets/ziko-atlas.png",
  "cell": {
    "width": 320,
    "height": 256,
    "safe_margin_x": 16,
    "safe_margin_y": 16
  },
  "frame_layout": {
    "rows": {
      "straight": [
        {
          "x": 0,
          "y": 0,
          "w": 320,
          "h": 256
        },
        {
          "x": 320,
          "y": 0,
          "w": 320,
          "h": 256
        }
      ],
      "turn": [
        {
          "x": 0,
          "y": 256,
          "w": 320,
          "h": 256
        },
        {
          "x": 320,
          "y": 256,
          "w": 320,
          "h": 256
        }
      ],
      "drift": [
        {
          "x": 0,
          "y": 512,
          "w": 320,
          "h": 256
        },
        {
          "x": 320,
          "y": 512,
          "w": 320,
          "h": 256
        }
      ],
      "boost": [
        {
          "x": 0,
          "y": 768,
          "w": 320,
          "h": 256
        },
        {
          "x": 320,
          "y": 768,
          "w": 320,
          "h": 256
        }
      ]
    }
  },
  "animation": {
    "rows": {
      "straight": {
        "fps": 8,
        "loop": true
      },
      "turn": {
        "fps": 10,
        "loop": false
      },
      "drift": {
        "fps": 12,
        "loop": true
      },
      "boost": {
        "fps": 14,
        "loop": true
      }
    }
  }
};
