/**
 * Prompt Builder for Unite Solar Quotation Document Generation
 *
 * Generates professional DOCX with:
 * - Clean, minimal design (no orange overload)
 * - Proper page breaks between sections
 * - Charts for financial data visualization
 * - Unite Solar branding and assets
 */

import {
  QuotationInput,
  CalculatedSummary,
  COMPANY_INFO,
  WARRANTY_TERMS,
  getDefaultTenureYears,
} from "@/types/quotation";

interface QuotationData {
  quotationNumber: string;
  client: {
    name: string;
    contactPerson?: string;
    address?: string;
    city?: string;
    state?: string;
  };
  input: QuotationInput;
  summary: CalculatedSummary;
  createdAt: number;
}

export function buildQuotationPrompt(
  data: QuotationData,
  jobId: string,
  assetsPath: string
): string {
  const { quotationNumber, client, input, summary } = data;
  const date = new Date(data.createdAt);
  const formattedDate = date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const tenureYears = getDefaultTenureYears(input.capacityKW);
  const emiPerKW = Math.round(summary.monthlyEMI / input.capacityKW);

  const outputFileName = `Quotation_${client.name.replace(/\\s+/g, "_")}_${input.capacityKW}kW_${jobId}.docx`;

  // Calculate BOQ items
  const totalPanels = Math.ceil((input.capacityKW * 1000) / input.panelWattage);
  const inverterCount = Math.ceil(input.capacityKW / 5);
  const spaceRequired = input.capacityKW * 100;

  // Calculate monthly data for charts
  const monthlyGeneration = input.capacityKW * 120; // kWh per month
  const annualGeneration = monthlyGeneration * 12;
  const monthlySavings = summary.estimatedSavingsPerMonth;
  const annualSavings = monthlySavings * 12;
  const lifetimeSavings = annualSavings * 25;

  // Chart data for 25-year projection
  const chartYears = [1, 5, 10, 15, 20, 25];
  const cumulativeSavings = chartYears.map((y) => Math.round(annualSavings * y));
  const cumulativeGeneration = chartYears.map((y) =>
    Math.round(annualGeneration * y)
  );

  return `You are generating a professional solar quotation DOCX document. Follow these instructions EXACTLY.

## TASK
Create "${outputFileName}" using the docx npm package.

## CRITICAL: ASSETS TO EMBED
Copy these files to your working directory FIRST:
\`\`\`javascript
const fs = require('fs');
const path = require('path');

// Copy assets from project
const assetsDir = '${assetsPath}';
const logoPath = path.join(assetsDir, 'logo.png');
const qrCodePath = path.join(assetsDir, 'qr-code.png');
const addressesPath = path.join(assetsDir, 'addresses.png');
const signaturePath = path.join(assetsDir, 'signature.png');

// Read images as buffers
const logoBuffer = fs.readFileSync(logoPath);
const qrCodeBuffer = fs.readFileSync(qrCodePath);
const addressesBuffer = fs.readFileSync(addressesPath);
const signatureBuffer = fs.readFileSync(signaturePath);
\`\`\`

## DESIGN PRINCIPLES (PROFESSIONAL, NOT GAUDY)
1. **Colors**: Use navy blue (#1a365d) for headers, dark gray (#374151) for body text
2. **Accent**: Orange (#EF7D21) ONLY for small highlights (bullet points, thin lines)
3. **Font**: Arial throughout - clean and professional
4. **Tables**: Light borders (#e5e7eb), WHITE backgrounds - NEVER black!
5. **Spacing**: Generous white space, don't cram content. ADD 2 EMPTY LINES AFTER HEADER on every page!
6. **QR CODE: ONLY in the footer! Do NOT put the QR code anywhere else in the document!**
7. **NO SIDE-BY-SIDE LAYOUTS: Everything must be SINGLE COLUMN, stacked vertically. No 2-column content!**
8. **IMAGE ASPECT RATIOS: Logo is 324x97 (3.34:1 ratio) - maintain proportions, don't squish!**

## PROFESSIONAL TABLE STYLING - MODERN CLEAN LOOK
Create a reusable table helper function:

\`\`\`javascript
// Define color constants
const COLORS = {
  headerBg: "1a365d",      // Navy blue header
  headerText: "FFFFFF",    // White header text
  rowWhite: "FFFFFF",      // White rows
  rowAlt: "f8fafc",        // Very light blue-gray for alternating
  border: "e2e8f0",        // Light gray border
  text: "374151",          // Dark gray text
  accent: "EF7D21",        // Orange accent
};

function createProfessionalTable(headers, rows, options = {}) {
  const { fullWidth = true, alternatingRows = true } = options;

  return new Table({
    width: fullWidth ? { size: 100, type: WidthType.PERCENTAGE } : undefined,
    borders: {
      top: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border },
      bottom: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border },
      left: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border },
      right: { style: BorderStyle.SINGLE, size: 6, color: COLORS.border },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
      insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLORS.border },
    },
    rows: [
      // Header row
      new TableRow({
        tableHeader: true,
        children: headers.map(h => new TableCell({
          shading: { fill: COLORS.headerBg, type: ShadingType.CLEAR },
          margins: { top: 100, bottom: 100, left: 150, right: 150 },
          children: [new Paragraph({
            children: [new TextRun({ text: h, bold: true, color: COLORS.headerText, size: 22, font: "Arial" })],
          })],
        })),
      }),
      // Data rows
      ...rows.map((row, i) => new TableRow({
        children: row.map(cell => new TableCell({
          shading: { fill: alternatingRows && i % 2 === 1 ? COLORS.rowAlt : COLORS.rowWhite, type: ShadingType.CLEAR },
          margins: { top: 80, bottom: 80, left: 150, right: 150 },
          children: [new Paragraph({
            children: [new TextRun({ text: cell, color: COLORS.text, size: 20, font: "Arial" })],
          })],
        })),
      })),
    ],
  });
}
\`\`\`

**TABLE DESIGN RULES:**
1. Header row: Navy blue (#1a365d) background, white bold text
2. Data rows: Alternating white (#FFFFFF) and light gray (#f8fafc)
3. Borders: Light gray (#e2e8f0), thin (4-6 size)
4. Cell padding: 80-150 twips for comfortable spacing
5. Font: Arial, size 20-22 for readability
6. **ALWAYS specify shading.fill - never leave undefined!**

## PAGE BREAKS - MANDATORY
Use \`new PageBreak()\` after EVERY major section. The document MUST have 9+ pages.

## CHARTS - CRITICAL REQUIREMENT
You MUST create TWO charts using the \`chart.js\` and \`chartjs-node-canvas\` packages:

### Chart 1: YOUR SAVINGS vs EMI (Horizontal Bar - Shows Client Gains Clearly)
\`\`\`javascript
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');

const chartWidth = 550;
const chartHeight = 250;
const chartCallback = (ChartJS) => {
  ChartJS.defaults.font.family = 'Arial';
};
const chartJSNodeCanvas = new ChartJSNodeCanvas({ width: chartWidth, height: chartHeight, chartCallback });

// Horizontal bar showing savings vs EMI - client sees GREEN (savings) is bigger!
const savingsChartConfig = {
  type: 'bar',
  data: {
    labels: ['Your Monthly Savings', 'Your EMI Payment'],
    datasets: [{
      data: [${monthlySavings}, ${summary.monthlyEMI}],
      backgroundColor: ['#16a34a', '#1a365d'],
      borderRadius: 6,
      barThickness: 40,
    }]
  },
  options: {
    indexAxis: 'y',
    responsive: false,
    plugins: {
      legend: { display: false },
      title: { display: true, text: 'Monthly Comparison - You Save More Than You Pay!', font: { size: 14, weight: 'bold' }, color: '#1a365d' }
    },
    scales: {
      x: { beginAtZero: true, ticks: { callback: (v) => '₹' + v.toLocaleString('en-IN') }, grid: { display: false } },
      y: { grid: { display: false } }
    }
  }
};
const savingsChartBuffer = await chartJSNodeCanvas.renderToBuffer(savingsChartConfig, 'image/png');
\`\`\`

### Chart 2: 25-Year Wealth Creation (Area Chart - Shows Growing Savings)
\`\`\`javascript
const projectionChartConfig = {
  type: 'line',
  data: {
    labels: ${JSON.stringify(chartYears.map((y) => "Year " + y))},
    datasets: [{
      label: 'Total Savings',
      data: ${JSON.stringify(cumulativeSavings.map((s) => Math.round(s / 100000)))},
      borderColor: '#16a34a',
      backgroundColor: 'rgba(22, 163, 74, 0.2)',
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#16a34a',
      pointRadius: 5,
    }]
  },
  options: {
    responsive: false,
    plugins: {
      legend: { display: false },
      title: { display: true, text: 'Your 25-Year Wealth Creation (₹ Lakhs)', font: { size: 14, weight: 'bold' }, color: '#1a365d' }
    },
    scales: {
      y: { beginAtZero: true, grid: { color: '#e5e7eb' }, ticks: { callback: (v) => '₹' + v + 'L' } },
      x: { grid: { display: false } }
    }
  }
};
const projectionChartBuffer = await chartJSNodeCanvas.renderToBuffer(projectionChartConfig, 'image/png');
\`\`\`

## NPM PACKAGES REQUIRED
\`\`\`bash
npm install docx chartjs-node-canvas chart.js canvas
\`\`\`

## DOCUMENT DATA

**Quotation:** ${quotationNumber}
**Date:** ${formattedDate}
**Client:** ${client.name}
**Contact:** ${client.contactPerson || "N/A"}
**Location:** ${input.location}
**Address:** ${client.address || ""}, ${client.city || ""}, ${client.state || ""}

**System Configuration:**
- Total Capacity: ${input.capacityKW} kW
- Solar Panels: ${totalPanels} x ${input.panelWattage}W Topcon Bifacial
- Inverters: ${inverterCount} x 5kW Grid-Tied (Deye)
- Mounting: ${input.roofType === "RCC" ? "Aluminum Rails on RCC" : "GI Structure on Sheet Roof"}
- Space Required: ${spaceRequired.toLocaleString("en-IN")} sq.ft
- Zero Export: ${input.includeZeroExport ? `Yes (${input.zeroExportCapacity || 40} kW)` : "No"}

**Financial Summary (BOOT Model):**
- Monthly EMI: Rs. ${summary.monthlyEMI.toLocaleString("en-IN")}/-
- Cost per kW/month: Rs. ${emiPerKW.toLocaleString("en-IN")}/-
- BOOT Tenure: ${input.tenureMonths} months (${tenureYears} years)
- Est. Monthly Generation: ${monthlyGeneration.toLocaleString("en-IN")} kWh
- Est. Monthly Savings: Rs. ${monthlySavings.toLocaleString("en-IN")}/-
- Est. Annual Savings: Rs. ${annualSavings.toLocaleString("en-IN")}/-
- 25-Year Savings: Rs. ${(lifetimeSavings / 100000).toFixed(1)} Lakhs

**Company Details:**
- ${COMPANY_INFO.fullName}
- GST: ${COMPANY_INFO.gst}
- Phone: ${COMPANY_INFO.phone}
- Email: ${COMPANY_INFO.email}

**Bank Details:**
- Bank: ${COMPANY_INFO.bank.name}
- Branch: ${COMPANY_INFO.bank.branch}
- Account: ${COMPANY_INFO.bank.accountNumber}
- IFSC: ${COMPANY_INFO.bank.ifsc}

**Warranty Package:**
- Product Warranty: ${WARRANTY_TERMS.productWarranty} years
- Performance Guarantee: ${WARRANTY_TERMS.performanceWarranty} years
- Inverter Warranty: ${WARRANTY_TERMS.inverterWarranty} years
- Free AMC: ${WARRANTY_TERMS.freeAMC} years
- Free Insurance: ${WARRANTY_TERMS.freeInsurance} years

## DOCUMENT STRUCTURE (FOLLOW MALLA REDDY REFERENCE EXACTLY)

**CRITICAL LAYOUT RULES:**
1. **NO SIDE-BY-SIDE LAYOUTS** - Everything must be single column, stacked vertically
2. **2 EMPTY LINES AFTER HEADER** - Add spacing so content doesn't touch the header
3. **PROPER IMAGE ASPECT RATIOS** - Logo is 324x97 pixels, maintain 3.34:1 ratio
4. **SIGNATURE GOES AFTER BENEFITS SECTION** - Not at top, not random place!

### PAGE 1: COVER PAGE ONLY (centered, nothing else on this page)
- 2 empty paragraphs first (spacing from header)
- Logo at top center (logoBuffer, width: 200, height: 60, type: "png")
- 4 empty lines
- Title: "ZERO INVESTMENT SOLAR EPC PROPOSAL" (navy #1a365d, 26pt, bold, centered)
- Subtitle: "(BOOT MODEL)" (navy #1a365d, 22pt, bold, centered)
- 2 empty lines
- "(Under ${input.tenureMonths} Months EMI Scheme with Ownership Transfer)" (gray, 11pt, centered)
- 6 empty lines
- "Prepared For:" (centered, 12pt)
- 1 empty line
- "${client.name}" (bold, 18pt, centered)
- 2 empty lines
- "Date: ${formattedDate}" (centered, 12pt)
- "Ref: ${quotationNumber}" (centered, 12pt)
>>> PAGE BREAK <<<

### PAGE 2: LETTER + PROJECT OBJECTIVE
- 2 empty paragraphs first (spacing from header)
- "To:" (left aligned, bold) ... "Dt. ${formattedDate}" (right aligned on same line)
- 1 empty line
- "M/S ${client.name}" (bold)
- "${client.address || ""}"
- "${client.city || ""}, ${client.state || ""}"
- 1 empty line
- "Subject: Proposal for ${input.capacityKW} kW On-Grid Solar Power System${input.includeZeroExport ? ` & ${input.zeroExportCapacity} kW Zero Export` : ""} (Commercial Application)"
- "Reference: ${quotationNumber}"
- 2 empty lines
- **"Dear Sir/Madam,"**
- 1 empty line
- "Greetings from Unite Solar, one of the fastest-growing solar energy solution providers."
- 1 empty line
- "We sincerely thank you for the opportunity to submit our Techno-Commercial Proposal for the installation of a ${input.capacityKW} kW On-Grid Solar Power System at your premises. We are confident our solution will significantly reduce your energy costs and carbon footprint."
- 1 empty line
- "Enclosed herewith is our proposal outlining system functionality, detailed pricing, and commercial terms & conditions."
- 2 empty lines
- **"PROJECT OBJECTIVE"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "The goal of this project is to harness solar energy and convert it into usable AC Power, operating in synchronization with existing Electricity Board (EB) power to minimize monthly power bills and promote the use of clean, renewable energy."
- 2 empty lines
- **"SCOPE OF PROJECT"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "Our scope includes:"
- "• Supply and Installation of a ${input.capacityKW} kW On-Grid Solar Power System${input.includeZeroExport ? ` & ${input.zeroExportCapacity} kW Zero Export` : ""}"
- "• Integration of solar energy with your existing grid and backup systems"
- "• Ensuring seamless synchronization of solar with EB and DG power during outages"
- "• Supporting your sustainability goals with Green Energy Certification"
>>> PAGE BREAK <<<

### PAGE 3: ABOUT SOLAR & SYSTEM FUNCTIONALITY
- 2 empty paragraphs first (spacing from header)
- **"ABOUT SOLAR POWER"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "Photovoltaic (PV) technology enables the direct conversion of sunlight into electricity. It is a clean, reliable, and sustainable power source that reduces dependence on fossil fuels and minimizes environmental impact."
- 1 empty line
- "Solar Power is the Fuel of the Future – Free, Clean & Limitless."
- 2 empty lines
- **"SYSTEM FUNCTIONALITY"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "System Priority: Solar Power → Grid Power"
- 1 empty line
- "On Sunny Days: Solar generation peaks around midday, ensuring maximum power contribution during business hours."
- "On Cloudy Days: The system automatically adjusts to available radiation and continues producing power. Grid power supplements the balance."
- 2 empty lines
- **"OUR ADVANTAGE"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "Unite Solar offers end-to-end solutions including:"
- "• Customized System Design"
- "• Installation & Commissioning"
- "• Net Metering Assistance"
- "• After-Sales Service & AMC"
- "• 100% Financing Options"
- "• Zero Investment Models (EMI = Power Bill)"
>>> PAGE BREAK <<<

### PAGE 4: SYSTEM CONFIGURATION + CLIENT REQUIREMENTS
- 2 empty paragraphs first (spacing from header)
- **"SYSTEM CONFIGURATION"** (section header, navy blue, bold, 18pt)
- 1 empty line
- System Configuration Table (full width, 2 columns):
| Parameter | Details |
|-----------|---------|
| System Capacity | ${input.capacityKW} kW |
| Solar Panels | ${totalPanels} x ${input.panelWattage}W Bifacial Topcon |
| Inverters | ${inverterCount} x 5kW Grid-Tie (Deye) |
| Mounting | ${input.roofType} Type Structure |
| Space Required | ${spaceRequired.toLocaleString("en-IN")} sq.ft |
- 2 empty lines
- **"CLIENT SCOPE & REQUIREMENTS"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "• Rooftop Space: Minimum 100 sq.ft per kWp required. Approximately ${spaceRequired.toLocaleString("en-IN")} sq.ft of shade-free rooftop area."
- "• 3-Phase Power Supply: Active 3-phase electricity service connection required."
- "• Electrical Safety Compliance: All safety measures must comply with MNRE/DISCOM norms."
- "• Bi-Directional Meter (Optional): Net meter for exporting surplus power to grid, subject to DISCOM approval."
- 1 empty line
- "Note: Cost of bi-directional meter and DISCOM approvals shall be borne by customer. Unite Solar will provide documentation guidance."
>>> PAGE BREAK <<<

### PAGE 5: SCOPE OF SUPPLY (DETAILED BOQ)
- 2 empty paragraphs first (spacing from header)
- **"BOQ for ${input.capacityKW} kW On-Grid Solar Power System${input.includeZeroExport ? ` & ${input.zeroExportCapacity} kW Zero Export` : ""}"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "Below is the detailed Bill of Quantities (BOQ):"
- 1 empty line
- BOQ table (full width, 5 columns):
| S.No | Item | Specification | Qty | Remarks |
|------|------|---------------|-----|---------|
| 1 | Solar PV Modules | ${input.panelWattage}W Topcon Bifacial | ${totalPanels} Nos | IEC certified, 30yr warranty |
| 2 | Module Mounting Structure | Aluminum rails, clamps, bolts | As Required | Based on roof layout |
| 3 | Module Clamps & Fasteners | End clamps, mid clamps, SS hardware | As Required | Match module frame |
| 4 | Inverter (Grid-Tie) | 5kW String Inverter (Deye) | ${inverterCount} Nos | With DC isolator |
| 5 | String Combiner / DCDB | Fuses, surge protection, isolators | 1 Set | As per inverter spec |
| 6 | AC Distribution Board | MCBs, isolator, surge protection | 1 Set | AC protection & metering |
| 7 | DC Cables | Solar DC cables (UV resistant) | As Required | Include 10-15% spare |
| 8 | AC Cables | XLPE/SWA as required | As Required | Size as per current |
| 9 | Cable Trays/Conduits | GI or PVC trays, conduits, clamps | As Required | Route array to inverter |
| 10 | Junction Boxes/MC4 | IP65 junctions, MC4 connectors | As Required | Proper IP rating |
| 11 | Earthing & Lightning | Earth pits, copper conductor | 3 Nos | Min 2-4 earth pits |
| 12 | Lightning Arrestor (SPD) | Class I & II for DC/AC | 1 Set | Both DC & AC side |
| 13 | Walkways/Roof Protection | Walkway platforms, protective matting | As Required | Safe maintenance access |
| 14 | Monitoring System | Wi-Fi gateway + sensors | 1 Set | Remote diagnostics |
| 15 | Safety Signage & PPE | Danger boards, PPE | As Required | Safety compliance |
| 16 | Testing & Commissioning | IR test, performance test | 1 Job | Final report & certificates |
| 17 | Documentation | As-built drawings, manuals | 1 Set | O&M manual, warranties |
| 18 | Transportation & Handling | Delivery, unloading, handling | 1 Job | Site coordinated |
${input.includeZeroExport ? `| 19 | Zero Export Device | ${input.zeroExportCapacity}kW capacity | 1 Set | Grid export limiter |` : ""}
>>> PAGE BREAK <<<

### PAGE 6: WARRANTY & COMMERCIAL TERMS
- 2 empty paragraphs first (spacing from header)
- **"WARRANTY AND PERFORMANCE TERMS"** (section header, navy blue, bold, 18pt)
- 1 empty line
- "Solar Panels:"
- "• IEC certified for performance and safety"
- "• Product Warranty: 12 Years"
- "• Performance Warranty: 30 Years (Minimum 88% output by year 25)"
- 1 empty line
- "Inverter & Equipment: As per manufacturer warranty (typically 5-10 years)"
- 2 empty lines
- **"COMMERCIAL TERMS & CONDITIONS"** (section header, navy blue, bold, 18pt)
- 1 empty line
- Commercial terms table (full width, 2 columns):
| Term | Details |
|------|---------|
| Prices | BOOT Model applicable in AP and Telangana |
| Taxes | GST can be claimed by Client |
| Payment Terms | ZERO Advance – BOOT Applicable |
| Delivery | Within 6-8 weeks from fund release |
| Civil Works | Covered in BOOT Model |
| Freight Charges | Covered in BOOT Model |
| Insurance | Covered in BOOT Model |
| AMC & Cleaning | Covered as per schedule |
>>> PAGE BREAK <<<

### PAGE 7: ROI & FINANCIAL SUMMARY
- 2 empty paragraphs first (spacing from header)
- **"ROI TABLE PER KW SOLAR"** (section header, navy blue, bold, 18pt)
- 1 empty line
- Financial summary table (full width, 2 columns):
| Parameter | Value |
|-----------|-------|
| Cost Per kW | Rs. ${emiPerKW.toLocaleString("en-IN")}/- per month |
| Total System Capacity | ${input.capacityKW} kW |
| BOOT Duration | ${input.tenureMonths} months |
| Monthly EMI | Rs. ${summary.monthlyEMI.toLocaleString("en-IN")}/- |
| Est. Monthly Savings | Rs. ${monthlySavings.toLocaleString("en-IN")}/- Approx |
- 2 empty lines
- Insert Chart 1 (savingsChartBuffer) - Horizontal bar showing "Your Savings vs Your EMI"
- 2 empty lines
- Insert Chart 2 (projectionChartBuffer) - 25-Year Wealth Creation
>>> PAGE BREAK <<<

### PAGE 8: BENEFITS & SIGNATURE
- 2 empty paragraphs first (spacing from header)
- **"Benefits & Terms"** (section header, navy blue, bold, 18pt)
- 1 empty line
- Bullet points (SINGLE COLUMN, one after another vertically):
  • Scheduled Comprehensive Annual Maintenance Contract (AMC) – Free for 5 Years
  • Free Panel Cleaning Services as per the schedule for 2 years
  • INSURANCE FREE FOR 5 YEARS
- 2 empty lines
- **"Service and Product Warranty"** (section header, navy blue, bold, 18pt)
- 1 empty line
- Bullet points (SINGLE COLUMN, one after another vertically):
  • 5 YEARS SERVICE WARRANTY
  • 30 YEARS PERFORMANCE GUARANTEE
  • 12 YEARS PRODUCT WARRANTY
  • 10 YEARS INVERTER WARRANTY
- 3 empty lines
- "Warm regards,"
- "For Unite Solar"
- 2 empty lines
- Signature image (signatureBuffer, width: 180, height: 41, type: "png") - Original is 267x61, ratio 4.38:1
- 1 empty line
- "Dr. Ravi Chandra Varma" (bold)
- "+91 ${COMPANY_INFO.phone}"
- "CEO"
- "(Unite Developers Global Inc)"
>>> PAGE BREAK <<<

### PAGE 9: COMPANY INFO & BANK DETAILS
- 2 empty paragraphs first (spacing from header)
- **"For UNITE SOLAR"** (section header, navy blue, bold, 18pt)
- "(UNITE DEVELOPERS GLOBAL INC)"
- "Empowering Clean Energy Solutions"
- "Contact: +91 ${COMPANY_INFO.phone}"
- "Email: ${COMPANY_INFO.email}"
- "Website: www.unitesolar.in"
- 3 empty lines
- **"BANK DETAILS SUBMITTED TO OUR FINANCIAL PARTNERS"** (section header, navy blue, bold, 18pt)
- 1 empty line
- Bank details table (full width, 2 columns):
| Field | Value |
|-------|-------|
| BANK NAME | ${COMPANY_INFO.bank.name} |
| COMPANY NAME | UNITE DEVELOPER'S GLOBAL INC |
| A/C NO | ${COMPANY_INFO.bank.accountNumber} |
| BRANCH | ${COMPANY_INFO.bank.branch} |
| IFSC CODE | ${COMPANY_INFO.bank.ifsc} |
| GST | ${COMPANY_INFO.gst} |
>>> PAGE BREAK <<<

### PAGE 10: CLIENT ACCEPTANCE
- 2 empty paragraphs first (spacing from header)
- **"For Client / Consumer"** (section header, navy blue, bold, 18pt)
- 3 empty lines
- "Authorized Signatory: ________________________________"
- 3 empty lines
- "Name: ________________________________"
- 3 empty lines
- "Designation: ________________________________"
- 3 empty lines
- "Date: ________________________________"
- 3 empty lines
- "Seal:"

## HEADER & FOOTER (ON EVERY PAGE) - CRITICAL
You MUST define a default section with headers and footers that apply to ALL pages.

**Header (3-column table, no borders):**
- Left cell: Logo image (logoBuffer) - width: 134, height: 40, type: "png" (maintains 3.34:1 aspect ratio from original 324x97)
- Center cell: "UNITE SOLAR" text, bold, centered
- Right cell: "${quotationNumber}" text, right aligned

**Footer (3 columns: Visakapatnam | Hyderabad | QR Code):**
Create a table with 3 columns - NO page numbers:
- Left column (40%): Visakapatnam address (LEFT aligned)
- Center column (40%): Hyderabad address (LEFT aligned - NOT centered!)
- Right column (20%): QR code only

**IMPORTANT: The QR code should ONLY appear in the footer. Do NOT put QR code anywhere else in the document!**

Footer layout (this exact order, ALL TEXT LEFT ALIGNED):
\`\`\`
|  Visakapatnam          |  Hyderabad              |  [QR Code]  |
|  Door # 31/33...       |  Cyber Gateway...       |             |
|  530020                |  500081                 |             |
\`\`\`

**Footer text sizes (10% larger than before):**
- City names (Visakapatnam, Hyderabad): size 22, bold, orange color
- Address lines: size 18, normal, dark gray

**IMPORTANT IMAGE SIZING AND TYPE - MAINTAIN ASPECT RATIOS:**
The original logo.png is 324x97 pixels (ratio ~3.34:1). DO NOT SQUISH IMAGES!
- Logo in header: width 134, height 40, type: "png" (maintains 3.34:1 ratio)
- Logo on cover page: width 200, height 60, type: "png" (maintains 3.34:1 ratio)
- QR code in footer ONLY: width 65, height 65, type: "png" (square, DO NOT USE ANYWHERE ELSE!)
- Signature: width 180, height 41, type: "png" (original is 267x61, ratio 4.38:1 - MAINTAIN THIS RATIO!)
- Charts: width 500, height 220, type: "png"

**CRITICAL: Always specify image type in ImageRun:**
\`\`\`javascript
new ImageRun({
  data: logoBuffer,
  transformation: { width: 120, height: 36 },
  type: "png",  // REQUIRED - prevents .undefined extension bug
})
\`\`\`

**CRITICAL: Add 2 empty paragraphs at the START of every page's content to create spacing from header!**
Each page should start with:
\`\`\`javascript
new Paragraph({ children: [] }), // Empty line 1
new Paragraph({ children: [] }), // Empty line 2
// Then actual content...
\`\`\`

Use this code pattern for headers/footers:
\`\`\`javascript
const doc = new Document({
  sections: [{
    properties: {},
    headers: {
      default: new Header({
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
            rows: [new TableRow({
              children: [
                new TableCell({ shading: { fill: "FFFFFF" }, children: [new Paragraph({ children: [new ImageRun({ data: logoBuffer, transformation: { width: 134, height: 40 }, type: "png" })] })], width: { size: 33, type: WidthType.PERCENTAGE } }),
                new TableCell({ shading: { fill: "FFFFFF" }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: "UNITE SOLAR", bold: true, size: 28, color: "1a365d", font: "Arial" })] })], width: { size: 34, type: WidthType.PERCENTAGE } }),
                new TableCell({ shading: { fill: "FFFFFF" }, children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "${quotationNumber}", size: 22, color: "374151", font: "Arial" })] })], width: { size: 33, type: WidthType.PERCENTAGE } }),
              ]
            })]
          })
        ]
      })
    },
    footers: {
      default: new Footer({
        children: [
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: { top: { style: BorderStyle.NONE }, bottom: { style: BorderStyle.NONE }, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE }, insideHorizontal: { style: BorderStyle.NONE }, insideVertical: { style: BorderStyle.NONE } },
            rows: [new TableRow({
              children: [
                // LEFT: Visakapatnam address (LEFT aligned)
                new TableCell({
                  shading: { fill: "FFFFFF" },
                  verticalAlign: VerticalAlign.TOP,
                  children: [
                    new Paragraph({ children: [new TextRun({ text: "Visakapatnam", color: "EF7D21", size: 22, bold: true, font: "Arial" })] }),
                    new Paragraph({ children: [new TextRun({ text: "Door # 31/33/115/1/2, Darshan Paradise", size: 18, color: "374151", font: "Arial" })] }),
                    new Paragraph({ children: [new TextRun({ text: "Assam Gardens, Neelamma Vepachettu", size: 18, color: "374151", font: "Arial" })] }),
                    new Paragraph({ children: [new TextRun({ text: "Visakapatnam - 530020", size: 18, color: "374151", font: "Arial" })] }),
                  ],
                  width: { size: 40, type: WidthType.PERCENTAGE }
                }),
                // CENTER: Hyderabad address (LEFT aligned - NOT centered!)
                new TableCell({
                  shading: { fill: "FFFFFF" },
                  verticalAlign: VerticalAlign.TOP,
                  children: [
                    new Paragraph({ children: [new TextRun({ text: "Hyderabad", color: "EF7D21", size: 22, bold: true, font: "Arial" })] }),
                    new Paragraph({ children: [new TextRun({ text: "Cyber Gateway, Block C, Wing 2", size: 18, color: "374151", font: "Arial" })] }),
                    new Paragraph({ children: [new TextRun({ text: "3rd Floor, Phase 2, Hitec City", size: 18, color: "374151", font: "Arial" })] }),
                    new Paragraph({ children: [new TextRun({ text: "Hyderabad, Telangana 500081", size: 18, color: "374151", font: "Arial" })] }),
                  ],
                  width: { size: 40, type: WidthType.PERCENTAGE }
                }),
                // RIGHT: QR Code only (this is the ONLY place QR code should appear in the entire document!)
                new TableCell({
                  shading: { fill: "FFFFFF" },
                  verticalAlign: VerticalAlign.CENTER,
                  children: [
                    new Paragraph({ alignment: AlignmentType.RIGHT, children: [new ImageRun({ data: qrCodeBuffer, transformation: { width: 65, height: 65 }, type: "png" })] }),
                  ],
                  width: { size: 20, type: WidthType.PERCENTAGE }
                }),
              ]
            })]
          })
        ]
      })
    },
    children: [/* page content */]
  }]
});
\`\`\`

## CODE STRUCTURE
\`\`\`javascript
const { Document, Packer, Paragraph, Table, TableRow, TableCell,
        TextRun, PageBreak, ImageRun, WidthType, BorderStyle,
        AlignmentType, Header, Footer, PageNumber } = require('docx');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
const fs = require('fs');

async function generateQuotation() {
  // 1. Read all image assets
  // 2. Generate chart images
  // 3. Build document sections with page breaks
  // 4. Create document with headers/footers
  // 5. Save using Packer.toBuffer() and fs.writeFileSync()
}

generateQuotation().then(() => console.log('Done'));
\`\`\`

## OUTPUT
Save as: ${outputFileName}

IMPORTANT:
- Make sure to await all chart generation
- Use async/await properly
- Each page break must use \`new PageBreak()\`
- Embed all 4 images from assets
- Embed both chart images you generate
- **CRITICAL: ALL ImageRun must include type: "png" to prevent .undefined extension bug**
- Example: new ImageRun({ data: buffer, transformation: { width: 100, height: 100 }, type: "png" })
- **CRITICAL: ALL TableCell must have shading: { fill: "FFFFFF" } for white or specified color - NEVER leave undefined!**
- **NO PAGE NUMBERS in footer - only addresses and QR code**
- **QR CODE ONLY IN FOOTER! Do not add QR code to cover page or any other section!**
- **Footer text: Both Visakapatnam and Hyderabad should be LEFT aligned, city names size 22, address lines size 18**
- **NO SIDE-BY-SIDE LAYOUTS! Everything must be single column, stacked vertically. No 2-column content layouts!**
- **ADD 2 EMPTY PARAGRAPHS at the start of every page content for spacing from header**
- **MAINTAIN IMAGE ASPECT RATIOS - Logo is 324x97 original (3.34:1 ratio), don't squish it!**
- Run the code after writing it`;
}

export function buildEditPrompt(
  data: QuotationData,
  editRequest: string,
  previousCode: string | null,
  jobId: string,
  assetsPath: string
): string {
  const outputFileName = `Quotation_${data.client.name.replace(/\\s+/g, "_")}_${data.input.capacityKW}kW_${jobId}.docx`;

  if (previousCode) {
    return `You need to modify an existing quotation document by editing the generation code.

User's requested changes: "${editRequest}"

Here is the existing JavaScript code that generated the previous version. Modify ONLY the parts needed for the user's changes. Keep everything else the same.

\`\`\`javascript
${previousCode}
\`\`\`

IMPORTANT:
- Save modified code as generate_quotation.js
- Apply ONLY the requested changes
- Do NOT rewrite from scratch
- Run: node generate_quotation.js
- Output file: ${outputFileName}`;
  }

  return `Modify the quotation document based on user request:

"${editRequest}"

${buildQuotationPrompt(data, jobId, assetsPath)}`;
}
