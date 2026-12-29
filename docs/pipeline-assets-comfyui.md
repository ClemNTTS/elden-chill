# Generation locale d'assets pixel art (ComfyUI)

Installe le 29 decembre 2026. Generation entierement locale et gratuite.

## Ce qui est installe, et ou

| Composant | Emplacement | Version |
| --- | --- | --- |
| comfy-cli | `%USERPROFILE%\.local\bin\comfy.exe` (via `uv tool`) | 1.33.0 |
| ComfyUI + ComfyUI-Manager | `D:\ComfyUI` | 0.50.0 |
| Python isole de ComfyUI | `D:\ComfyUI\.venv` | 3.12, PyTorch 2.14.1+cu130 |
| SDXL Base 1.0 | `D:\ComfyUI\models\checkpoints\sd_xl_base_1.0.safetensors` | 6,9 Go |
| LoRA Pixel Art XL | `D:\ComfyUI\models\loras\pixel-art-xl.safetensors` | 171 Mo |
| VAE fp16-fix | `D:\ComfyUI\models\vae\sdxl-vae-fp16-fix.safetensors` | 335 Mo |
| ControlNet Union SDXL ProMax (xinsir, Apache-2.0) | `D:\ComfyUI\models\controlnet\controlnet-union-sdxl-promax.safetensors` | 2,3 Go |
| Plugin Claude Code comfy-local | `~/.claude/settings.json` (`extraKnownMarketplaces`, `enabledPlugins`) | comfy-mcp 0.11 |
| Skill globale | `~/.claude/skills/pixel-asset/` | |
| Configuration du jeu | `.claude/pixel-asset.json` | |
| Workflows ComfyUI par categorie | `tools/assetgen/workflows/*.json` | |
| Sorties (ignorees par git) | `tmp/assetgen/` | |

Aucun noeud personnalise : les workflows n'utilisent que le coeur de ComfyUI.

Materiel constate : RTX 3060 12 Go, pilote 610.88, 16 Go de RAM. ComfyUI tourne
sans option de lancement ; 20 s par image en 1024x1024. La RAM est la limite :
fermer Docker Desktop, Teams et les navigateurs avant de generer.

## Usage courant

```
comfy launch --background          # demarrer (interface : http://127.0.0.1:8188)
comfy stop                         # arreter
python %USERPROFILE%\.claude\skills\pixel-asset\scripts\pixelgen.py status
python %USERPROFILE%\.claude\skills\pixel-asset\scripts\pixelgen.py gen ennemi goule "rotting ghoul with long claws" --seeds 4
```

Chaque generation ecrit dans `tmp/assetgen/<categorie>/<nom>/` le brut, l'asset
final, un rapport et `compare.png` (existants en haut, generes en bas).

## Post-traitement, dans l'ordre

1. Reduction a la grille native : un pixel par bloc de 8, en moyennant le coeur
   du bloc (1024 -> 128).
2. Detourage : mesure du fond uni sur les bords, remplissage depuis les bords,
   retrait du fond enferme, de l'ombre au sol et des ilots parasites.
3. Retrait du socle (trait d'ombre sous les pieds), contraste cale sur les
   centiles de luminance des sprites existants, palette verrouillee sur ces
   sprites et reduite a 14 couleurs.
4. Recadrage sur le sujet, mise a la boite `fit` par vote majoritaire (chaque
   pixel prend la couleur dominante de son bloc).
5. Contour 1 px, pose dans la cellule, base sur la ligne d'ancrage.
6. Verification : dimensions, nombre de couleurs, alpha binaire, ancrage,
   remplissage de la cellule.

## Resultats des tests du 29 decembre 2026

Regle d'usage issue des tests : **toujours generer avec `--like`**, c'est-a-dire
a partir d'un sprite existant de silhouette proche (`--like 2` = troisieme
reference de la categorie, ou un chemin). Le modele en reprend la pose, le
profil et les proportions. Sans cette option il dessine de face.

```
pixelgen.py gen ennemi goule "rotting ghoul with long claws" --seeds 4 --like assets/sprites/mortvivant/mortvivant_idle_01.png
```

| Categorie | Verdict avec `--like` |
| --- | --- |
| Ennemi 64x64 | Bon. Profil droit, pieds propres, palette et contraste cales sur les sprites existants ; les 18 frames derivees passent `validate_monster_frames.py`. Moins de detail fin que les planches actuelles. |
| Boss 96x96 | Moyen. Pose et gabarit corrects, rendu plus mou et teintes moins tenues que les boss actuels. Pas d'outil d'animation en 96 px. |
| Decor 480x270 | Bon. Pixels plus gros que le camp actuel (160x90 agrandi 3 fois). |
| Equipement et icone 16x16 | Utilisable. Formes lisibles dans le style des atlas, a condition de partir d'une cellule de la meme famille. Le sujet demande n'est suivi qu'en partie. |
| Tileset | Texture correcte, non raccordable, sans usage dans le jeu. |
| Personnage 32x32 | Insuffisant. Le resultat recopie le heros source. Garder le pack MiniElementsHeroes. |

Aucun asset genere n'a ete integre au jeu.

### Guidage par ControlNet (`--control canny`)

Ajoute a `--like`, il impose les contours de la reference pendant tout le
debruitage au lieu de partir de son image. Teste sur les boss et un loup :
le sujet demande est mieux respecte (un demon sort en demon, cornes et hache
comprises) et les aplats sont plus nets ; 25 s par image au lieu de 20. Le
detail reste en dessous des boss actuels. `--control tile` donne une bouillie :
ne pas l'utiliser.

Avec `--like`, la palette du sujet est desormais celle du sprite de reference
(`palette_from_like`) : il sort dans la gamme neutre que la teinture du jeu
attend.

```
pixelgen.py gen boss roi_demon "towering horned demon king with a huge axe" --seeds 4 --like 0 --control canny
```

## Licences

- SDXL Base 1.0 : CreativeML Open RAIL++-M. Le concedant ne revendique aucun
  droit sur les images generees ; restrictions d'usage en annexe A de la licence.
- Pixel Art XL (nerijs) : `creativeml-openrail-m` d'apres Hugging Face. Page
  Civitai non verifiee.
- VAE fp16-fix : MIT. ComfyUI : GPL-3.0. comfy-skills : MIT.

A relire soi-meme avant toute publication commerciale.

## Maintenance

```
comfy update all                       # ComfyUI et ses dependances
uv tool upgrade comfy-cli              # la CLI
comfy model --help                     # gestion des modeles
```

- Le plugin comfy-local exige comfy-cli >= 1.14 dans le PATH. Il expose aussi
  des modeles partenaires payants (`partner_generate`, `comfy generate`,
  `--where cloud`) : ne pas les utiliser.
- Changer un reglage de categorie : `.claude/pixel-asset.json`, puis
  `pixelgen.py export-workflows tools/assetgen/workflows` pour resynchroniser.
- Desinstaller : supprimer `D:\ComfyUI`, `uv tool uninstall comfy-cli`, retirer
  `comfy-skills` et `comfy-local@comfy-skills` de `~/.claude/settings.json`,
  supprimer `~/.claude/skills/pixel-asset`.
