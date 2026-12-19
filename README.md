# 💱 Currency Converter

Convert between Brazilian reais, US dollars and euros, with rates that refresh every minute.

### 👉 [Open the converter](https://gabrielgrc.github.io/currency-converter/)

![The converter showing 100 BRL converted to USD, with a yellow half for BRL and a green half for USD](preview.png)

## ✨ Features

- 🔄 **Fresh rates:** updates every minute, with a "last updated" time and a countdown to the next one.
- ⚡ **Instant results:** type on either side and the other side updates right away.
- 🎨 **A colour for each currency:** 🟡 BRL, 🟢 USD and 🔵 EUR.
- 📈 **Rate changes:** see how much each rate moved since the last update.
- 🔢 **Flexible number formats:** `1.234,56` and `1,234.56` both work.
- 🛟 **Backup rates:** if live rates are unavailable, the page says so and uses the most recent rates it can get.
- 📱 **Any screen:** works on desktop, tablet and phone.

## 🕹️ How to use

1. Choose a currency on each side.
2. Type an amount on either side.
3. Press the round button in the middle to switch the currencies.

## 🚀 Run it locally

There is nothing to install or build.

```bash
git clone https://github.com/gabrielgrc/currency-converter.git
cd currency-converter
```

Then open `index.html` in your browser. You need an internet connection to load the rates.

## ⚙️ How the rates work

| | Source | Updates | When it is used |
|---|---|---|---|
| 🟢 **Live** | [AwesomeAPI](https://docs.awesomeapi.com.br/api-de-moedas) | Every minute | By default |
| 🟠 **Saved** | Last live rates, kept in your browser | – | When an update fails and they are less than 24 hours old |
| 📅 **Daily** | [ExchangeRate-API](https://www.exchangerate-api.com) | Once a day | When there are no recent live rates |

- 🧮 The live rate is the midpoint between the buying and selling prices. EUR to USD is calculated from the two BRL rates.
- 😴 Updates pause while the tab is in the background.
- ⏳ If AwesomeAPI reports that its request quota was exceeded, the page waits 10 minutes before trying again.

> ⚠️ These are reference rates. Banks and card issuers add their own margin.

## 🛠️ Built with

Plain **HTML**, **CSS** and **JavaScript**, with no frameworks or dependencies. The typeface is [Archivo](https://fonts.google.com/specimen/Archivo), loaded from Google Fonts.

## 📁 Project structure

```text
currency-converter/
├── index.html            Page structure
├── style.css             Colours, layout and responsive design
├── script.js             Rates, conversion and the update timer
├── favicon.svg           Browser tab icon
├── apple-touch-icon.png  Home screen icon for iPhone and iPad
├── preview.png           Screenshot used in this README
└── README.md
```

## 🗺️ Ideas for the future

- 🌍 More currencies
- 📊 A chart of recent rates
- 🧪 Automated tests

## 🤝 Contributing

Found a bug or have an idea? [Open an issue](https://github.com/gabrielgrc/currency-converter/issues) or send a pull request.

## 👤 Author

Made by [@gabrielgrc](https://github.com/gabrielgrc).
