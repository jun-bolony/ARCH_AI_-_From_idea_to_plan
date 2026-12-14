// frontend/src/components/chat/MermaidViewerDialog.tsx
// v0.18.21: use namespace-aware SVG construction for TypeScript-safe export parsing.

import { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@mui/material';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import MermaidDiagram from './MermaidDiagram';
import SuccessSnackbar from '../common/SuccessSnackbar';
import { useLanguage } from '../../context/LanguageContext';

interface MermaidViewerDialogProps {
  open: boolean;
  onClose: () => void;
  code: string | null;
}

interface SaveFilePickerOptions {
  suggestedName?: string;
  types?: Array<{
    description: string;
    accept: Record<string, string[]>;
  }>;
}

interface FileSystemWritableLike {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
  abort?(): Promise<void>;
}

interface FileSystemFileHandleLike {
  createWritable(): Promise<FileSystemWritableLike>;
}

interface WindowWithFileSystemAccess extends Window {
  showSaveFilePicker?: (
    options?: SaveFilePickerOptions,
  ) => Promise<FileSystemFileHandleLike>;
}

const PNG_FILE_NAME = 'architecture-diagram.png';
const PNG_BACKGROUND_COLOR = '#101827';
const PNG_SCALE = 2;
const PNG_MAX_DIMENSION = 8192;
const PNG_PADDING = 24;
const DIALOG_SIDE =
  'min(640px, calc(100dvh - 64px), calc(100vw - 64px))';
let exportRenderCounter = 0;

function isSafeEmbeddedResource(value: string): boolean {
  const normalized = value.trim();
  return (
    normalized.startsWith('#') ||
    /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(normalized)
  );
}

function sanitizeCssResources(css: string): string {
  return css
    .replace(/@import\s+[^;]+;?/gi, '')
    .replace(
      /url\(\s*(['"]?)(.*?)\1\s*\)/gi,
      (match, _quote: string, url: string) =>
        isSafeEmbeddedResource(url) ? match : 'none',
    );
}

function sanitizeSvgForCanvas(svg: SVGSVGElement): void {
  const elements = [svg, ...Array.from(svg.querySelectorAll('*'))];

  elements.forEach((element) => {
    Array.from(element.attributes).forEach((attribute) => {
      const attributeName = attribute.localName.toLowerCase();
      const value = attribute.value.trim();

      if (
        attributeName === 'href' ||
        attributeName === 'src' ||
        attributeName === 'poster' ||
        attributeName === 'data'
      ) {
        if (value && !isSafeEmbeddedResource(value)) {
          element.removeAttributeNS(attribute.namespaceURI, attribute.localName);
        }
        return;
      }

      if (attributeName === 'srcset') {
        element.removeAttributeNS(attribute.namespaceURI, attribute.localName);
        return;
      }

      if (value.toLowerCase().includes('url(')) {
        element.setAttributeNS(
          attribute.namespaceURI,
          attribute.name,
          sanitizeCssResources(attribute.value),
        );
      }
    });

    if (element.tagName.toLowerCase() === 'style') {
      element.textContent = sanitizeCssResources(element.textContent ?? '');
    }
  });
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'name' in error &&
    error.name === 'AbortError'
  );
}

async function renderSvgForExport(code: string): Promise<SVGSVGElement> {
  const mermaidModule = await import('mermaid');
  const mermaid = mermaidModule.default;
  exportRenderCounter += 1;

  const renderId = `mermaid-export-${Date.now()}-${exportRenderCounter}`;
  let svgMarkup: string;

  mermaid.initialize({
    startOnLoad: false,
    theme: 'dark',
    securityLevel: 'loose',
    htmlLabels: false,
  });

  try {
    const rendered = await mermaid.render(renderId, code);
    svgMarkup = rendered.svg;
  } finally {
    // Restore the normal interactive diagram configuration after export.
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      securityLevel: 'loose',
      htmlLabels: true,
    });
  }

  const parsedDocument = new DOMParser().parseFromString(
    svgMarkup,
    'image/svg+xml',
  );

  const parsedRoot = parsedDocument.documentElement;
  const svgNamespace = 'http://www.w3.org/2000/svg';

  if (
    parsedDocument.querySelector('parsererror') ||
    parsedRoot.namespaceURI !== svgNamespace ||
    parsedRoot.localName.toLowerCase() !== 'svg'
  ) {
    throw new Error('The diagram could not be prepared for PNG export.');
  }

  // Create a correctly typed SVG root and import its content explicitly.
  // DOMParser.documentElement is typed as HTMLElement by the DOM library,
  // so importing it directly and asserting SVGSVGElement fails strict tsc.
  const importedSvg = document.createElementNS(svgNamespace, 'svg');
  Array.from(parsedRoot.attributes).forEach((attribute) => {
    importedSvg.setAttributeNS(
      attribute.namespaceURI,
      attribute.name,
      attribute.value,
    );
  });
  Array.from(parsedRoot.childNodes).forEach((child) => {
    importedSvg.appendChild(document.importNode(child, true));
  });

  return importedSvg;
}

function getSvgDimensions(svg: SVGSVGElement): {
  width: number;
  height: number;
} {
  const viewBox = svg.viewBox.baseVal;
  const bounds = svg.getBoundingClientRect();
  let graphicBounds = { width: 0, height: 0 };
  try {
    graphicBounds = svg.getBBox();
  } catch {
    // The viewBox and rendered bounds remain available in modern browsers.
  }
  const width =
    viewBox.width ||
    Number.parseFloat(svg.getAttribute('width') ?? '') ||
    bounds.width ||
    graphicBounds.width;
  const height =
    viewBox.height ||
    Number.parseFloat(svg.getAttribute('height') ?? '') ||
    bounds.height ||
    graphicBounds.height;

  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    throw new Error(
      'The diagram has invalid dimensions and cannot be exported.',
    );
  }

  return { width, height };
}

async function createPngBlob(svg: SVGSVGElement): Promise<Blob> {
  const { width, height } = getSvgDimensions(svg);
  const svgClone = svg.cloneNode(true) as SVGSVGElement;
  svgClone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svgClone.setAttribute('width', String(width));
  svgClone.setAttribute('height', String(height));

  // External resources taint a canvas when the serialized SVG is rasterized.
  // Keep local fragment references and embedded raster images, but remove
  // remote assets and imported stylesheets from the export-only clone.
  sanitizeSvgForCanvas(svgClone);

  if (!svgClone.hasAttribute('viewBox')) {
    svgClone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  }

  const svgMarkup = new XMLSerializer().serializeToString(svgClone);
  const svgBlob = new Blob([svgMarkup], {
    type: 'image/svg+xml;charset=utf-8',
  });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(new Error('The diagram image could not be prepared.'));
      image.src = svgUrl;
    });

    const squareContentSize = Math.max(width, height);
    const scale = Math.min(
      PNG_SCALE,
      PNG_MAX_DIMENSION / (squareContentSize + PNG_PADDING * 2),
    );
    const canvas = document.createElement('canvas');
    const canvasSide = Math.ceil(
      (squareContentSize + PNG_PADDING * 2) * scale,
    );
    canvas.width = canvasSide;
    canvas.height = canvasSide;

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('The browser could not create an image canvas.');
    }

    context.fillStyle = PNG_BACKGROUND_COLOR;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const imageX = PNG_PADDING + (squareContentSize - width) / 2;
    const imageY = PNG_PADDING + (squareContentSize - height) / 2;
    context.drawImage(
      image,
      imageX * scale,
      imageY * scale,
      width * scale,
      height * scale,
    );

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('The browser could not encode the diagram as PNG.'));
        }
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

function downloadBlob(blob: Blob, fileName: string): void {
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
}

export default function MermaidViewerDialog({
  open,
  onClose,
  code,
}: MermaidViewerDialogProps) {
  const { t } = useLanguage();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hasRenderedSvg, setHasRenderedSvg] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const handleSvgChange = useCallback((svg: SVGSVGElement | null): void => {
    svgRef.current = svg;
    setHasRenderedSvg(svg !== null);
    if (svg === null) {
      setSaveError(null);
    }
  }, []);

  const handleSavePng = useCallback(async (): Promise<void> => {
    const currentSvg = svgRef.current;
    if (!currentSvg || !code || !open || isSaving) {
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const windowWithPicker = window as WindowWithFileSystemAccess;
      let fileHandle: FileSystemFileHandleLike | null = null;
      if (typeof windowWithPicker.showSaveFilePicker === 'function') {
        try {
          fileHandle = await windowWithPicker.showSaveFilePicker({
            suggestedName: PNG_FILE_NAME,
            types: [
              {
                description: t('diagram.pngImageDescription'),
                accept: { 'image/png': ['.png'] },
              },
            ],
          });
        } catch (error) {
          if (isAbortError(error)) {
            return;
          }
          // Continue with the browser download fallback if the picker fails.
        }
      }

      // Render a standalone SVG with native text labels for export only.
      // The currently displayed Mermaid diagram keeps its original styling.
      const exportSvg = await renderSvgForExport(code);
      const pngBlob = await createPngBlob(exportSvg);

      if (fileHandle) {
        const writable = await fileHandle.createWritable();
        try {
          await writable.write(pngBlob);
          await writable.close();
        } catch (error) {
          try {
            await writable.abort?.();
          } catch {
            // Preserve the original write error.
          }
          throw error;
        }
        setSaveSuccess(t('notifications.diagramSaved'));
      } else {
        downloadBlob(pngBlob, PNG_FILE_NAME);
        setSaveSuccess(t('notifications.pngDownloadStarted'));
      }
    } catch (error) {
      if (!isAbortError(error)) {
        setSaveError(t('notifications.pngSaveFailed'));
      }
    } finally {
      setIsSaving(false);
    }
  }, [code, isSaving, open, t]);

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth={false}
        aria-labelledby="mermaid-viewer-dialog-title"
        sx={{
          '& .MuiDialog-paper': {
            display: 'flex',
            flexDirection: 'column',
            width: DIALOG_SIDE,
            height: DIALOG_SIDE,
            maxWidth: 'none',
            maxHeight: 'none',
            minWidth: 0,
            minHeight: 0,
            m: '32px',
            boxSizing: 'border-box',
            overflow: 'hidden',
          },
        }}
      >
        <DialogTitle id="mermaid-viewer-dialog-title" sx={{ flexShrink: 0 }}>
          {t('diagram.title')}
        </DialogTitle>
        <DialogContent
          dividers
          sx={{
            display: 'flex',
            flex: '1 1 0%',
            flexDirection: 'column',
            minWidth: 0,
            minHeight: 0,
            overflow: 'hidden',
            p: 2,
          }}
        >
          {code ? (
            <MermaidDiagram code={code} onSvgChange={handleSvgChange} />
          ) : (
            <Box sx={{ py: 4, textAlign: 'center', flex: 1 }}>
              {t('diagram.noDiagram')}
            </Box>
          )}
          {saveError && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {saveError}
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ flexShrink: 0 }}>
          <Button
            onClick={handleSavePng}
            startIcon={
              isSaving ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <FileDownloadOutlinedIcon />
              )
            }
            disabled={!code || !hasRenderedSvg || isSaving}
          >
            {isSaving ? t('diagram.saving') : t('diagram.savePng')}
          </Button>
          <Button onClick={onClose}>{t('diagram.close')}</Button>
        </DialogActions>
      </Dialog>
      <SuccessSnackbar
        open={saveSuccess !== null}
        message={saveSuccess ?? ''}
        onClose={() => setSaveSuccess(null)}
      />
    </>
  );
}
