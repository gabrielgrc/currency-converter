# Currency Converter

A simple, responsive web-based currency converter that allows users to convert between Brazilian Reais (BRL), US Dollars (USD) and Euros (EUR). Rates refresh every minute while the page is open, and the result updates as you type.

## Demo

You can view the live version of the project here: [Currency Converter](https://gabrielgrc.github.io/currency-converter/)

---

## Features

- Convert between BRL, USD and EUR, typing in either amount.
- Rates refreshed every minute, with a "last updated" time and a countdown.
- Falls back to a daily rate, clearly labelled, when live rates are unavailable.
- Accepts both `1.234,56` and `1,234.56`.
- Responsive, keyboard-accessible design.

---

## Project Structure

The project consists of three main files:

- **`index.html`**  
  The main structure of the web page, including input fields, buttons, and containers for displaying the conversion results.

- **`style.css`**  
  Provides a clean and modern design for the web app, including responsive layout and button hover effects.

- **`script.js`**  
  Contains all the logic for fetching exchange rates, handling currency conversions, and dynamically updating the UI.

---

## How to Use

1. **Choose the currencies** on each side.
2. **Type an amount** on either side. The other side updates immediately.
3. Use the round **switch button** to swap the currencies.

---

## Technical Details

- **Live rates**: [AwesomeAPI](https://docs.awesomeapi.com.br/api-de-moedas), without an API key. Each refresh is one request for USD-BRL and EUR-BRL; EUR-USD is calculated from them. The rate is the midpoint between the buying and selling prices.
- **Fallback**: [ExchangeRate-API](https://www.exchangerate-api.com), updated once a day. Live rates from the last 24 hours are preferred over it.
- **Saving quota**: refreshing pauses while the tab is in the background, the latest rates are kept in `localStorage`, and after a "quota exceeded" answer (HTTP 429) the page waits 10 minutes before trying again.

---

## Installation and Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/gabrielgrc/currency-converter.git

2. Navigate to the project folder:
   ```bash
   cd currency-converter

3. Open the index.html file in your browser.

---

## Technologies Used

- **HTML5** for structure. 
- **CSS3** for styling.
- **JavaScript** for logic and API integration.

---

## Future Improvements

- Add support for more currencies.
- Add unit tests for JavaScript functions.

---

## Contributions

Contributions are welcome! Feel free to open an issue or submit a pull request.

---

## Acknowledgments

- [AwesomeAPI](https://docs.awesomeapi.com.br/api-de-moedas) for providing live exchange rates.
- [ExchangeRate API](https://www.exchangerate-api.com) for providing the daily fallback rates.
- [MDN Web Docs](https://developer.mozilla.org/en-US/) for helpful documentation.
