const fs = require("fs");
const readline = require("readline");
const homeDir = require("os").homedir();
const path = require("path");
// const { dMMMToDate } = require("./utilities");
const {
  exportToFile,
  parseCSVLine,
  parseValue,
  toMNumber,
  addTagsByConcept,
} = require("./advance_reader");

const outputPath = 
  homeDir + "/_TEMP_/";  // Mac
// "/mnt/c/Users/ErnestoValle/TEMP_toDel/"; // Windows
const fileName = "GD_Full.csv"; //Nombre del archivo CSV de entrada [GD_Test.csv, GD_Full.csv]
const inputCsv = path.join(__dirname, `../_External/input/${fileName}`);

//VARIABLES:
var monthName ;
const recordTemplate = {
    type:"", currency:"", date:"", description:"", category:"", subcategory:"", amount:0, account:"", notes:""
}

function csvToJsonReader(csvFilePath, jsonFilePath = null, options = {}) {
    return new Promise((resolve, reject) => {
        const {
            delimiter = ",",
            parseNumbers = true,
            parseBooleans = true,
            skipEmptyLines = true,
        } = options;

         // Set output file path
    if (!jsonFilePath) {
      const baseName = path.basename(csvFilePath, path.extname(csvFilePath));
      // jsonFilePath = path.join(path.dirname(csvFilePath), `${baseName}.json`);
      jsonFilePath = path.join(path.dirname(csvFilePath), `${baseName}.json`);
    }
    console.log(`(out) jsonFilePath: ${jsonFilePath}`);

    const jsonArray = [];
    // var monthName ;
    const year = new Date().getFullYear();
    let headers = [];
    let operationDate = "yyyy-mm-dd";
    let processingError = null;
    let isFirstLine = true; //primera linea es Titulos y nombre de campo
    let lineNumber = 0;

    //Crea la instancia que lee el documento linea por linea (Modulo readline)
    const rl = readline.createInterface({
      input: fs.createReadStream(csvFilePath),
      crlfDelay: Infinity,
    });

    //LECTURA DE LINEAS
    rl.on("line", (line) => {
      lineNumber++;

      // Skip empty lines if configured
      if (skipEmptyLines && !line.trim()) return;

      try {

        if (isFirstLine) {
          //<== This assumes that First line are headers and collumn/field name
          // Parse headers
          headers = parseCSVLine(line, delimiter); //MONTH	Income	Cash	Credit	Debit
          isFirstLine = false;
        }

        else{
          const values = parseCSVLine(line, delimiter);

          // Skip comments and truly empty records.
          if (values.every((value) => !value.trim())) return;

          const firstValue = (values[0] || "").trim();
          if (firstValue.startsWith("#") || !firstValue) return;

          if (values.length !== 5) {
            throw new Error(`The line must contain 5 columns, but found ${values.length}`);
          }

          // Empty amount fields are valid; only non-empty fields must be numeric.
          const amountColumns = values.slice(1, 5);
          const invalidAmount = amountColumns.find((value) => {
            if (!value.trim()) return false;
            return !/^-?[$€£]?\s*[\d,.]+%?$/.test(value.trim());
          });
          if (invalidAmount !== undefined) {
            throw new Error(`Invalid amount on line ${lineNumber}: "${invalidAmount}"`);
          }

          // Day description: update the date for the transactions that follow it.
          const dayMatch = firstValue.match(/^\*?\s*(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\b.*)?$/i);
          if (dayMatch) {
             monthName = headers[0].trim();
            const monthMap = {
              january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2,
              april: 3, apr: 3, may: 4, june: 5, jun: 5, july: 6, jul: 6,
              august: 7, aug: 7, september: 8, sep: 8, sept: 8, october: 9, oct: 9,
              november: 10, nov: 10, december: 11, dec: 11,
            };
            const month = monthMap[monthName.toLowerCase()];
            const day = Number(dayMatch[2]);            

            if (month === undefined) {
              throw new Error(`Invalid month name in header: "${monthName}"`);
            }

            const date = new Date(year, month, day);
            if (
              day < 1 || day > 31 ||
              date.getFullYear() !== year ||
              date.getMonth() !== month ||
              date.getDate() !== day
            ) {
              throw new Error(`Invalid day line ${lineNumber}: "${firstValue}"`);
            }

            operationDate = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            return;
          }

          const income = toMNumber(values[1]);
          const cash = toMNumber(values[2]);
          const credit = toMNumber(values[3]);
          const debit = toMNumber(values[4]);

          const firstParenthesis = firstValue.indexOf("(");
          const lastParenthesis = firstValue.lastIndexOf(")");
          const detail = firstParenthesis !== -1 && lastParenthesis > firstParenthesis
            ? firstValue.substring(firstParenthesis + 1, lastParenthesis).trim()
            : null;

          const firstBracket = firstValue.indexOf("[");
          const lastBracket = firstValue.lastIndexOf("]");
          const foreignAmount = firstBracket !== -1 && lastBracket > firstBracket
            ? toMNumber(firstValue.substring(firstBracket + 1, lastBracket).trim())
            : 0;

          const foreign = firstValue.startsWith("*") ||
            (firstValue.includes("[") && firstValue.includes("]"));

          const concept = firstValue
            .replace(/^\*\s*/, "")
            .replace(/\s*\[[^\]]*\]\s*/, "")
            .replace(/\s*\([^)]*\)\s*$/, "")
            .trim();

          const gastoObject = {
            concepto: concept,
            ingreso: income,
            efectivo: cash,
            credito: credit,
            debito: debit,
            moneda: "CAD",
            banco: credit !== 0 || debit !== 0
              ? "Scotiabank" //(foreign ? "Bancomer" : "Scotiabank")
              : "Cash",
            fechaEstadoCuenta: operationDate,
            fecha: new Date(`${operationDate}T00:00:00.000Z`),
            etiquetas: [],
            notas: firstValue,
          };

          if (detail) gastoObject.detalle = detail;

          gastoObject.etiquetas = addTagsByConcept(gastoObject);

          if (foreign) {
            gastoObject.extranjero = true;
            gastoObject.amt = {
              descripcion: detail || "foreign expense",
              cantidad: foreignAmount,
              divisa: "MXN", //default
            };
          }

          jsonArray.push(gastoObject);

        }// <-- Fin else lineas
      } catch (error) {
        processingError = error;
        console.error(`❌ Error: processing line ${lineNumber}: ${error.message}`);
        rl.close();
      }
    });

    // CIERRE DE LECTURA Y ESCRITURA DE SALIDA
    rl.on("close", () => {
      if (processingError) {
        reject(processingError);
        return;
      }

      let datename = `${year}${String(new Date(`${year}-${monthName}-01`).getMonth() + 1).padStart(2, "0")}`;
      jsonFilePath = path.join(jsonFilePath, `gd-records_${datename}.json`);
      console.log("\n\n2) Escribiendo salida...");
      exportToFile(jsonFilePath, jsonArray, reject, csvFilePath, resolve);
      generateFinancialSummary(jsonArray);
      
    });

    rl.on("error", (err) => {
      reject(err);
    });
  });
}



/* ############################################################## */
/* ############################################################## */
/* ############################################################## */

/* ******  Usage examples. (To self running). */
async function main() {
    const myOptions =  {
      delimiter: "\t",
      parseNumbers: true,
      parseBooleans: true,
      skipEmptyLines: true,
    };
  try {
    console.log("🚀 START. main...");

    // const result = await csvToJsonReader(inputCsv, outputJson, myOptions);
    const result = await csvToJsonReader(inputCsv, outputPath, myOptions);


    console.log("\n 🏁 END. Conversion completed! ");
    //console.log(`(output) First record: \n`, JSON.stringify(result.data[0], null, 2));
  } catch (error) {
    console.error("Error:", error);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

module.exports = { csvToJsonReader, generateFinancialSummary };

function generateFinancialSummary(jsonArray) {
  const roundMoney = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

  const sumIncome = roundMoney(jsonArray.reduce((sum, record) => sum + (Number(record.ingreso) || 0), 0));
  const sumCash = roundMoney(jsonArray.reduce((sum, record) => sum + (Number(record.efectivo) || 0), 0));
  const sumDebit = roundMoney(jsonArray.reduce((sum, record) => sum + (Number(record.debito) || 0), 0));
  const sumCredit = roundMoney(jsonArray.reduce((sum, record) => sum + (Number(record.credito) || 0), 0));
  const totalExpenses = roundMoney(sumCash + sumDebit + sumCredit);
  const balance = roundMoney(sumIncome - totalExpenses);
  const rateExpenses = sumIncome === 0 ? 0 : Math.round((totalExpenses / sumIncome) * 1_000_000) / 1_000_000;
  const savingRatio = sumIncome === 0 ? 0 : Math.round((balance / sumIncome) * 1_000_000) / 1_000_000;

  const summary = {
    sumIncome,
    sumCash,
    sumCredit,
    sumDebit,
    totalExpenses,
    balance,
    rateExpenses,
    savingRatio,
  };

  console.log("\n📊 Financial summary:");
  console.log(JSON.stringify( summary)); //summary, null, 2));

// Helper to format currency: "$ 6,672.68"
const money = (n) =>
  '$ ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Helper to format percentage: "88.80%"
const pct = (n) => (n * 100).toFixed(2) + '%';

// Build the table (tab-separated)
// const month = 'November';
const table = [
  `\n::${monthName}::                     \t \u03A3-Income\t \u03A3-Cash\t \u03A3-Credit\t \u03A3-Debit`,
  `Total                                \t${money(summary.sumIncome)}\t${money(summary.sumCash)}\t${money(summary.sumCredit)}\t${money(summary.sumDebit)}`,
  `### Tot. Expenses                    \t    \t    \t${pct(summary.rateExpenses)}\t${money(summary.totalExpenses)}`,
  `### Deficit(-)/Super(+) [Difference] \t    \t    \t${pct(summary.savingRatio)}\t${money(summary.balance)}`
].join('\n');

console.log(table + "\n\n");

  // Optional JSON file export:
  // const summaryPath = path.join(homeDir, `/_TEMP_/gd-summary${datename}.json`);
  // fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), "utf8");
  // console.log(`📁 Summary output: ${summaryPath}`);

  return summary;
}