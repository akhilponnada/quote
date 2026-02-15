import { spawn, execSync } from "child_process";
import path from "path";
import fs from "fs";
import os from "os";

interface ClaudeCodeResult {
  success: boolean;
  output: string;
  error?: string;
  filePath?: string;
  generatedCode?: string;
}

const GENERATED_DOCS_DIR = path.join(process.cwd(), "generated-docs");

export function ensureGeneratedDocsDir(): void {
  if (!fs.existsSync(GENERATED_DOCS_DIR)) {
    fs.mkdirSync(GENERATED_DOCS_DIR, { recursive: true });
  }
}

type ProgressCallback = (stage: string, percent: number) => Promise<void>;

export async function runClaudeCode(
  prompt: string,
  jobId: string,
  onProgress?: ProgressCallback
): Promise<ClaudeCodeResult> {
  ensureGeneratedDocsDir();

  const jobDir = path.join(GENERATED_DOCS_DIR, "jobs", jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  // Copy assets to job directory for document generation
  const assetsDir = path.join(process.cwd(), "public", "assets");
  const assets = ["logo.png", "qr-code.png", "addresses.png", "signature.png"];

  for (const asset of assets) {
    const srcPath = path.join(assetsDir, asset);
    if (fs.existsSync(srcPath)) {
      fs.copyFileSync(srcPath, path.join(jobDir, asset));
    }
  }

  // Also copy any SVG logo if it exists (legacy)
  const publicDir = path.join(process.cwd(), "public");
  const logoSvgSrc = path.join(publicDir, "logo.svg");
  if (fs.existsSync(logoSvgSrc)) {
    fs.copyFileSync(logoSvgSrc, path.join(jobDir, "logo.svg"));
  }

  return new Promise((resolve) => {
    // Resolve full path to claude CLI
    let claudePath = "claude";
    const nodeBinDir = path.join(os.homedir(), "node-v20.18.1-linux-x64", "bin");
    const localBin = path.join(os.homedir(), ".local", "bin");

    // Check common locations
    for (const dir of [nodeBinDir, localBin, "/usr/local/bin", "/opt/homebrew/bin"]) {
      const candidate = path.join(dir, "claude");
      if (fs.existsSync(candidate)) {
        claudePath = candidate;
        break;
      }
    }

    // Fallback to which
    if (claudePath === "claude") {
      try {
        claudePath = execSync("which claude", { encoding: "utf-8" }).trim();
      } catch {
        // keep default
      }
    }

    const envCopy = { ...process.env };
    delete envCopy.ANTHROPIC_FOUNDRY_RESOURCE; // must be unset for Azure Foundry
    delete envCopy.CLAUDECODE; // allow nested Claude Code sessions

    const env = {
      ...envCopy,
      PATH: `${nodeBinDir}:${localBin}:/usr/local/bin:/opt/homebrew/bin:${process.env.PATH || ""}`,
      CLAUDE_CODE_USE_FOUNDRY: process.env.CLAUDE_CODE_USE_FOUNDRY || "1",
      ANTHROPIC_FOUNDRY_BASE_URL: process.env.ANTHROPIC_FOUNDRY_BASE_URL || "",
      ANTHROPIC_FOUNDRY_API_KEY: process.env.ANTHROPIC_FOUNDRY_API_KEY || "",
      ANTHROPIC_MODEL: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514",
    };

    console.log(`[Quotation Gen] Spawning: ${claudePath} in ${jobDir}`);
    console.log(`[Quotation Gen] FOUNDRY_BASE_URL present: ${!!env.ANTHROPIC_FOUNDRY_BASE_URL}`);
    console.log(`[Quotation Gen] USE_FOUNDRY: ${env.CLAUDE_CODE_USE_FOUNDRY}, MODEL: ${env.ANTHROPIC_MODEL}`);

    // Write prompt to file to avoid stdin buffering issues
    const promptFile = path.join(jobDir, "prompt.txt");
    fs.writeFileSync(promptFile, prompt);
    console.log(`[Quotation Gen] Prompt written to ${promptFile} (${prompt.length} chars)`);

    // Initialize npm and install required packages
    try {
      console.log(`[Quotation Gen] Setting up npm environment...`);
      execSync('npm init -y', { cwd: jobDir, stdio: 'pipe' });
      execSync('npm install docx chartjs-node-canvas chart.js canvas --save', {
        cwd: jobDir,
        stdio: 'pipe',
        timeout: 120000 // 2 minutes for all packages
      });
      console.log(`[Quotation Gen] All packages installed (docx, chartjs-node-canvas, chart.js, canvas)`);
    } catch (npmErr) {
      console.error(`[Quotation Gen] npm setup error:`, npmErr);
    }

    const child = spawn(
      "bash",
      ["-c", `cat "${promptFile}" | "${claudePath}" --dangerously-skip-permissions`],
      {
        cwd: jobDir,
        env,
        timeout: 600000, // 10 minutes
      }
    );

    let stdout = "";
    let stderr = "";
    let lastProgress = 10;
    const startTime = Date.now();

    // Progress stages based on Claude Code output patterns
    // These patterns match what Claude Code actually outputs during generation
    const progressStages = [
      // Early stages - Claude is processing the prompt
      { pattern: /Write|Creating file|generate/i, percent: 20, msg: "Writing generation script..." },
      { pattern: /require.*docx|const.*=.*require/i, percent: 25, msg: "Loading document library..." },
      { pattern: /readFileSync|fs\.read/i, percent: 30, msg: "Loading assets..." },
      { pattern: /ChartJSNodeCanvas|chart/i, percent: 35, msg: "Initializing charts..." },
      { pattern: /renderToBuffer|await.*chart/i, percent: 40, msg: "Generating charts..." },
      { pattern: /new Document|Document\(/i, percent: 45, msg: "Creating document structure..." },
      { pattern: /Header|header/i, percent: 50, msg: "Adding headers & footers..." },
      { pattern: /Table|TableRow|TableCell/i, percent: 55, msg: "Building tables..." },
      { pattern: /ImageRun|logo|image/i, percent: 60, msg: "Embedding images..." },
      { pattern: /Packer|toBuffer/i, percent: 65, msg: "Packing document..." },
      { pattern: /writeFileSync|fs\.write/i, percent: 70, msg: "Writing DOCX file..." },
      // Claude Code specific patterns
      { pattern: /Bash|Running|node /i, percent: 72, msg: "Executing generation script..." },
      { pattern: /success|Done|completed/i, percent: 75, msg: "Generation completing..." },
      { pattern: /\.docx|Quotation_/i, percent: 78, msg: "Document created..." },
    ];

    // Time-based progress increment (fallback)
    // Gradually increase progress every 5 seconds if no patterns match
    const progressMessages = [
      "AI analyzing requirements...",
      "Preparing document structure...",
      "Generating content...",
      "Building document sections...",
      "Adding visual elements...",
      "Finalizing document...",
    ];
    let timeProgressIndex = 0;

    const progressInterval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const elapsedSeconds = Math.floor(elapsed / 1000);

      // Calculate time-based progress (10% to 75% over ~90 seconds)
      const timeProgress = Math.min(75, 10 + Math.floor(elapsedSeconds / 1.5));

      // Only update if time-based is higher than pattern-based
      if (timeProgress > lastProgress && timeProgress < 76) {
        lastProgress = timeProgress;
        const msgIndex = Math.min(timeProgressIndex, progressMessages.length - 1);
        const msg = progressMessages[msgIndex];

        console.log(`[Quotation Gen] Time-based progress: ${timeProgress}% - ${msg}`);
        if (onProgress) {
          onProgress(msg, timeProgress).catch(() => {});
        }

        // Advance message every ~15 seconds
        if (elapsedSeconds % 15 === 0 && elapsedSeconds > 0) {
          timeProgressIndex++;
        }
      }
    }, 3000); // Check every 3 seconds

    child.stdout.on("data", (data: Buffer) => {
      const chunk = data.toString();
      stdout += chunk;

      // Check for progress indicators in output
      for (const stage of progressStages) {
        if (stage.pattern.test(chunk) && stage.percent > lastProgress) {
          lastProgress = stage.percent;
          console.log(`[Quotation Gen] Pattern match: ${stage.percent}% - ${stage.msg}`);
          if (onProgress) {
            onProgress(stage.msg, stage.percent).catch(() => {});
          }
          break;
        }
      }

      // Log progress periodically
      if (stdout.length % 5000 < chunk.length) {
        console.log(`[Quotation Gen] Output received: ${stdout.length} chars, progress: ${lastProgress}%`);
      }
    });

    child.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      clearInterval(progressInterval); // Stop time-based progress
      console.log(`[Quotation Gen] Claude exited with code ${code}`);
      if (stderr) console.log(`[Quotation Gen] stderr: ${stderr.slice(0, 500)}`);
      console.log(`[Quotation Gen] stdout (last 500): ${stdout.slice(-500)}`);

      // Always check for generated file, even on non-zero/null exit code
      const docFile = findDocFile(jobDir);

      if (docFile) {
        const destPath = path.join(GENERATED_DOCS_DIR, path.basename(docFile));
        fs.copyFileSync(docFile, destPath);

        // Read the generated JS code if it exists
        const generatedCode = findAndReadJsCode(jobDir);

        console.log(`[Quotation Gen] File generated: ${destPath} (exit code: ${code})`);
        resolve({
          success: true,
          output: stdout,
          filePath: destPath,
          generatedCode: generatedCode ?? undefined,
        });
      } else if (code === 0) {
        console.log(`[Quotation Gen] No .docx/.pdf found in ${jobDir}`);
        resolve({
          success: false,
          output: stdout,
          error: "No document file generated. Output: " + stdout.slice(-500),
        });
      } else {
        resolve({
          success: false,
          output: stdout,
          error: stderr || `Process exited with code ${code}`,
        });
      }
    });

    child.on("error", (err) => {
      clearInterval(progressInterval); // Stop time-based progress
      console.error(`[Quotation Gen] Spawn error: ${err.message}`);
      resolve({
        success: false,
        output: "",
        error: `Failed to spawn claude at ${claudePath}: ${err.message}`,
      });
    });
  });
}

function findAndReadJsCode(dir: string): string | null {
  const candidates = [
    "generate_quotation.js",
    "create_quotation.js",
    "generate.js",
    "index.js",
  ];
  for (const name of candidates) {
    const filePath = path.join(dir, name);
    if (fs.existsSync(filePath)) {
      try {
        return fs.readFileSync(filePath, "utf-8");
      } catch {
        // ignore
      }
    }
  }
  // Fallback: find any .js file
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (
        entry.isFile() &&
        entry.name.endsWith(".js") &&
        entry.name !== "prompt.txt"
      ) {
        try {
          return fs.readFileSync(path.join(dir, entry.name), "utf-8");
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function findDocFile(dir: string, depth = 0): string | null {
  if (depth > 3) return null;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (
        entry.isFile() &&
        (entry.name.endsWith(".docx") || entry.name.endsWith(".pdf"))
      ) {
        return fullPath;
      }
      if (
        entry.isDirectory() &&
        !entry.name.startsWith(".") &&
        entry.name !== "node_modules"
      ) {
        const found = findDocFile(fullPath, depth + 1);
        if (found) return found;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function getGeneratedDocPath(filename: string): string {
  return path.join(GENERATED_DOCS_DIR, filename);
}

export function listGeneratedDocs(): string[] {
  ensureGeneratedDocsDir();
  try {
    return fs
      .readdirSync(GENERATED_DOCS_DIR)
      .filter((f) => f.endsWith(".docx") || f.endsWith(".pdf"));
  } catch {
    return [];
  }
}

export function getAssetsPath(): string {
  return path.join(process.cwd(), "public", "assets");
}

export function readFileBuffer(filePath: string): Buffer | null {
  try {
    return fs.readFileSync(filePath);
  } catch {
    return null;
  }
}

export function getFileStats(filePath: string): { size: number; name: string } | null {
  try {
    const stats = fs.statSync(filePath);
    return {
      size: stats.size,
      name: path.basename(filePath),
    };
  } catch {
    return null;
  }
}
