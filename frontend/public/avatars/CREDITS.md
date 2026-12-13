# Avatar credits

The avatar files are third-party assets. They are **not** covered by this project's MIT licence.

| File | In this repo? | Source | Licence |
|---|---|---|---|
| `female.glb` | Yes | `avatars/brunette.glb` from [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead), created with [Ready Player Me](https://readyplayer.me/) | [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/): non-commercial use only, with attribution (per the TalkingHead README). Replace it before any commercial use. |
| `male.glb` | **No** (git-ignored) | Optional. Add your own avatar here to enable the Male option. | Use only an avatar whose licence allows your use. **Never commit an avatar without a stated licence.** |

The app checks for `male.glb` on load and hides the Male option if it is missing.

## Replacing the avatars

Avatars must be full-body GLB files with ARKit and Oculus viseme blend shapes and a Mixamo-compatible rig (see the
[TalkingHead README](https://github.com/met4citizen/TalkingHead#appendix-a-create-your-own-3d-avatar)).
A good licence-clean option is a CC0 avatar made in Blender with the
[MPFB](https://static.makehumancommunity.org/mpfb.html) extension; TalkingHead's own `avatars/mpfb.glb` sample is CC0.
