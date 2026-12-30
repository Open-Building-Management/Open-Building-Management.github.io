# BIOS

Ceci est une collection.

On peut créer une collection pour faire découvrir un produit.

Pour chaque produit, on organise un ensemble de fichiers markdown avec autant de variantes qu'on a de langues supportées.

dans `_config.yaml` : 

```yml
collections:
  bios:
    output: false
```

Les fichiers de la collection sont destinés à être utilisés sous forme de cards dans un carousel et `output: false` sert à ce que jekyll ne les traduise pas automatiquement en html.

On a ensuite un layout de produit qui met en oeuvre le include `product.html`

Seuls les 2 fichiers markdown finaux sont destinés à être traduit en html : 

- `en/bios.md`
- `fr/bios.md`

Voici le contenu de `en/bios.md` :


```md
---
layout: bios
lang: en
permalink: /en/bios/
---
```
