# Bahrain Gold Tracker

A small bilingual (English / Urdu) web app that shows the live gold spot price
and converts it to Bahrain dinar per gram for 24K, 22K, 21K and 18K gold,
with a weight calculator.

Built for Azhar, Bahrain.

## Features

- Live XAU spot price in USD per troy ounce and per gram
- Bahrain dinar (BHD) price per gram by karat (24K / 22K / 21K / 18K)
- Calculator: weight in grams × karat → spot value in BHD
- English ⇄ Urdu toggle (with right-to-left layout)
- Auto-refresh every 60 seconds

## How the conversion works

```
USD per gram  = spot price per troy ounce / 31.1034768
BHD per gram  = USD per gram × 0.376 × (karat / 24)
```

The Bahraini dinar is pegged to the US dollar at 1 BHD = 2.65957 USD
(1 USD = 0.376 BHD). Shop prices may include making charges and premiums
on top of the spot value shown here.

## Run it

No build step. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Data source

Live spot price from [Gold-API.com](https://api.gold-api.com/price/XAU)
(free, no API key required). This app is for information only and is not
investment advice.

## Roadmap

- [ ] Price history chart
- [ ] Price alerts (e.g. notify when 22K drops below a target)
- [ ] Silver (XAG) tracking
