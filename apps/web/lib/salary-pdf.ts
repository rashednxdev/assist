const A4_W = 210;
const A4_H = 297;
const LEGAL_LONG = 355.6;
const LEGAL_SHORT = 215.9;
/** Pages up to this much taller than their sheet (any height for `.tr-fit`) are shrunk onto one sheet instead of being split. */
const SHRINK_LIMIT = 1.3;
/** Must match the `.salary-tr-form` font in globals.css. */
const FORM_FONT = 'Nikosh';
/** Largest enlargement of a `.tr-autofit` page's content. */
const FIT_MAX = 1.4;
/** Single-line parts that must not start wrapping when a page's content is enlarged. */
const FIT_KEEP_LINES =
  'tr, .tr-head-line, .tr-fields > div, .tr-p2-row, .tr-page-no, .tr-attach-kicker, .tr-attach-title, .tr-attach-head, .tr-p2-heading';

interface Sheet {
  w: number;
  h: number;
  orientation: 'portrait' | 'landscape';
}

/** `.tr-legal-l` pages print on Legal landscape; every other page on A4 portrait. */
function sheetOf(page: HTMLElement): Sheet {
  return page.classList.contains('tr-legal-l')
    ? { w: LEGAL_LONG, h: LEGAL_SHORT, orientation: 'landscape' }
    : { w: A4_W, h: A4_H, orientation: 'portrait' };
}

/**
 * Enlarges a `.tr-autofit` page's `.tr-fit-body` as far as it fits the sheet, narrowing it by the same factor
 * so the scaled content keeps the page width. Pages already taller than the sheet are left alone.
 * Returns a callback that restores the page.
 */
function fitPage(page: HTMLElement, sheet: Sheet): () => void {
  const body = page.querySelector<HTMLElement>(':scope > .tr-fit-body');
  if (!body || !page.classList.contains('tr-autofit')) return () => {};
  const style = getComputedStyle(page);
  const innerW = page.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const availH =
    (page.clientWidth * sheet.h) / sheet.w - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  if (body.offsetHeight >= availH) return () => {};
  const watched = Array.from(body.querySelectorAll<HTMLElement>(FIT_KEEP_LINES));
  const baseHeights = watched.map((el) => el.offsetHeight);
  const reset = () => {
    body.style.width = '';
    body.style.transform = '';
    body.style.transformOrigin = '';
  };
  const fits = (k: number) => {
    body.style.width = `${innerW / k}px`;
    return body.offsetHeight * k <= availH && watched.every((el, i) => el.offsetHeight <= baseHeights[i]! + 1);
  };
  let lo = 1;
  let hi = FIT_MAX;
  if (fits(hi)) lo = hi;
  else {
    for (let i = 0; i < 10; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
  }
  body.style.width = `${innerW / lo}px`;
  body.style.transform = `scale(${lo})`;
  body.style.transformOrigin = 'top left';
  return reset;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not render the form'));
    img.src = src;
  });
}

export function pdfFileName(...parts: string[]): string {
  const name = parts
    .join(' ')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${name || 'document'}.pdf`;
}

const ELEMENT_PDF_MARGIN = 8;

type PdfLibs = [typeof import('html-to-image'), typeof import('jspdf')];

/** Start the heavy PDF libraries and the Nikosh file before the user clicks Download. */
const libsReady: Promise<PdfLibs> | null =
  typeof window === 'undefined' ? null : Promise.all([import('html-to-image'), import('jspdf')]);

let nikoshCss: Promise<string> | null = null;

/** One embedded @font-face, reused for every download so the font file is not fetched again. */
function embeddedNikoshCss(): Promise<string> {
  if (typeof window === 'undefined') return Promise.resolve('');
  if (!nikoshCss) {
    nikoshCss = fetch('/fonts/nikosh.woff2')
      .then((res) => {
        if (!res.ok) throw new Error('font');
        return res.blob();
      })
      .then(
        (blob) =>
          new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const dataUrl = String(reader.result);
              resolve(
                `@font-face{font-family:"Nikosh";font-style:normal;font-weight:100 900;src:url("${dataUrl}") format("woff2");}`,
              );
            };
            reader.onerror = () => reject(reader.error ?? new Error('font'));
            reader.readAsDataURL(blob);
          }),
      )
      .catch(() => '');
  }
  return nikoshCss;
}

if (typeof window !== 'undefined') {
  const warm = () => {
    void libsReady;
    void embeddedNikoshCss();
  };
  window.requestIdleCallback(warm);
}

function loadPdfLibs(): Promise<PdfLibs> {
  return libsReady ?? Promise.all([import('html-to-image'), import('jspdf')]);
}

/**
 * Renders `root` as it appears on screen onto A4 portrait sheets (sliced when taller than a sheet) and
 * downloads it. Elements marked `data-pdf-exclude` or `print:hidden` are left out.
 */
export async function downloadElementPdf(
  root: HTMLElement,
  fileName: string,
  options?: { orientation?: 'portrait' | 'landscape' },
): Promise<void> {
  const orientation = options?.orientation ?? 'portrait';
  const [{ toJpeg, getFontEmbedCSS }, { jsPDF }] = await loadPdfLibs();
  if (document.fonts.status !== 'loaded') await document.fonts.ready;
  const fontEmbedCSS = (await embeddedNikoshCss()) || (await getFontEmbedCSS(root).catch(() => ''));
  const dataUrl = await toJpeg(root, {
    quality: 0.92,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
    fontEmbedCSS,
    cacheBust: false,
    filter: (node) =>
      !(node instanceof HTMLElement) ||
      !(node.hasAttribute('data-pdf-exclude') || node.classList.contains('print:hidden')),
  });
  const img = await loadImage(dataUrl);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation, compress: true });
  const pageW = orientation === 'landscape' ? A4_H : A4_W;
  const pageHFull = orientation === 'landscape' ? A4_W : A4_H;
  const w = pageW - ELEMENT_PDF_MARGIN * 2;
  const pageH = pageHFull - ELEMENT_PDF_MARGIN * 2;
  const height = (img.height * w) / img.width;
  const pxPerMm = img.width / w;
  for (let offset = 0, first = true; offset < height - 1; offset += pageH, first = false) {
    if (!first) pdf.addPage('a4', orientation);
    const sliceH = Math.min(pageH, height - offset);
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = Math.ceil(sliceH * pxPerMm);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not render the bill');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, -Math.floor(offset * pxPerMm));
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', ELEMENT_PDF_MARGIN, ELEMENT_PDF_MARGIN, w, sliceH);
  }
  pdf.save(fileName);
}

/** Renders every `.tr-page` inside `root` onto its own sheet and downloads them as one PDF. */
export async function downloadFormPdf(root: HTMLElement, fileName: string): Promise<void> {
  await downloadFormPdfFromRoots([root], fileName);
}

/**
 * Renders every `.tr-page` across one or more form roots into a single PDF
 * (e.g. Form 21 bill + note + sanction in one download).
 */
export async function downloadFormPdfFromRoots(roots: HTMLElement[], fileName: string): Promise<void> {
  const [{ toJpeg, getFontEmbedCSS }, { jsPDF }] = await loadPdfLibs();
  const liveRoots = roots.filter(Boolean);
  liveRoots.forEach((root) => root.classList.add('tr-capture'));
  const resets: Array<() => void> = [];
  try {
    if (document.fonts.status !== 'loaded') {
      await Promise.all([
        document.fonts.load(`16px ${FORM_FONT}`, 'অ১'),
        document.fonts.load(`bold 16px ${FORM_FONT}`, 'অ১'),
      ]).catch(() => undefined);
      await document.fonts.ready;
    }
    const pages = liveRoots.flatMap((root) => Array.from(root.querySelectorAll<HTMLElement>('.tr-page')));
    if (pages.length === 0) throw new Error('Nothing to download');
    const fontEmbedCSS =
      (await embeddedNikoshCss()) || (await getFontEmbedCSS(liveRoots[0]!).catch(() => ''));
    const prepared = pages.map((page) => {
      const sheet = sheetOf(page);
      resets.push(fitPage(page, sheet));
      return { page, sheet, footer: page.querySelector<HTMLElement>('.tr-attach-footer') };
    });
    const shots = await Promise.all(
      prepared.map(({ page }) =>
        toJpeg(page, {
          quality: 0.92,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          fontEmbedCSS,
          cacheBust: false,
        }),
      ),
    );
    resets.forEach((reset) => reset());
    resets.length = 0;
    const firstSheet = prepared[0]!.sheet;
    const pdf = new jsPDF({
      unit: 'mm',
      format: [firstSheet.w, firstSheet.h],
      orientation: firstSheet.orientation,
      compress: true,
    });
    let first = true;
    const addSheet = (sheet: Sheet) => {
      if (!first) pdf.addPage([sheet.w, sheet.h], sheet.orientation);
      first = false;
    };
    /** Places link areas over the annexure footer's links, which are flattened into the image. */
    const linkOwnFooter = (page: HTMLElement, footer: HTMLElement, x0: number, y0: number, mmPerPx: number) => {
      const base = page.getBoundingClientRect();
      footer.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => {
        const r = a.getBoundingClientRect();
        pdf.link(x0 + (r.left - base.left) * mmPerPx, y0 + (r.top - base.top) * mmPerPx, r.width * mmPerPx, r.height * mmPerPx, {
          url: a.href,
        });
      });
    };
    prepared.forEach(({ page, sheet, footer }, index) => {
      const dataUrl = shots[index]!;
      const height = (page.offsetHeight * sheet.w) / page.offsetWidth;
      if (height <= sheet.h * SHRINK_LIMIT || page.classList.contains('tr-fit')) {
        addSheet(sheet);
        const scale = Math.min(1, sheet.h / height);
        const w = sheet.w * scale;
        pdf.addImage(dataUrl, 'JPEG', (sheet.w - w) / 2, 0, w, height * scale);
        if (footer) linkOwnFooter(page, footer, (sheet.w - w) / 2, 0, w / page.offsetWidth);
        return;
      }
      for (let offset = 0; offset < height - 1; offset += sheet.h) {
        addSheet(sheet);
        pdf.addImage(dataUrl, 'JPEG', 0, -offset, sheet.w, height);
        if (footer && offset + sheet.h >= height - 1) linkOwnFooter(page, footer, 0, -offset, sheet.w / page.offsetWidth);
      }
    });
    pdf.save(fileName);
  } finally {
    resets.forEach((reset) => reset());
    liveRoots.forEach((root) => root.classList.remove('tr-capture'));
  }
}
