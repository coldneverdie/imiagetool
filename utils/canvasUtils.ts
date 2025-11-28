import { UploadedImage, StitchSettings } from '../types';

export const loadImageDimensions = (file: File): Promise<{ width: number; height: number; url: string }> => {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.width, height: img.height, url });
    };
    img.onerror = reject;
    img.src = url;
  });
};

export const generateStitchedImage = async (
  images: UploadedImage[],
  settings: StitchSettings
): Promise<string> => {
  if (images.length === 0) return '';

  // 1. Calculate Canvas Dimensions & Image Positions
  let canvasWidth = 0;
  let canvasHeight = 0;
  const positions: { x: number; y: number; w: number; h: number; img: HTMLImageElement }[] = [];

  // Helper to load HTMLImageElements
  const loadedImages = await Promise.all(
    images.map(imgData => new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = imgData.url;
    }))
  );

  const { mode, gap, padding, backgroundColor, scaleToFit, columns, roundCorners } = settings;

  if (mode === 'vertical') {
    // Determine target width
    const targetWidth = scaleToFit ? loadedImages[0].width : Math.max(...loadedImages.map(i => i.width));
    
    let currentY = padding;
    loadedImages.forEach(img => {
      let drawW = img.width;
      let drawH = img.height;

      if (scaleToFit) {
        const scale = targetWidth / img.width;
        drawW = targetWidth;
        drawH = img.height * scale;
      }

      positions.push({
        x: padding + (scaleToFit ? 0 : (targetWidth - drawW) / 2), // Center if not scaling
        y: currentY,
        w: drawW,
        h: drawH,
        img
      });
      currentY += drawH + gap;
    });

    canvasWidth = targetWidth + (padding * 2);
    canvasHeight = currentY - gap + padding; // Remove last gap, add bottom padding

  } else if (mode === 'horizontal') {
    // Determine target height
    const targetHeight = scaleToFit ? loadedImages[0].height : Math.max(...loadedImages.map(i => i.height));
    
    let currentX = padding;
    loadedImages.forEach(img => {
      let drawW = img.width;
      let drawH = img.height;

      if (scaleToFit) {
        const scale = targetHeight / img.height;
        drawH = targetHeight;
        drawW = img.width * scale;
      }

      positions.push({
        x: currentX,
        y: padding + (scaleToFit ? 0 : (targetHeight - drawH) / 2), // Center if not scaling
        w: drawW,
        h: drawH,
        img
      });
      currentX += drawW + gap;
    });

    canvasHeight = targetHeight + (padding * 2);
    canvasWidth = currentX - gap + padding;

  } else if (mode === 'grid') {
    const cols = Math.max(1, columns);
    
    // Assume all columns have equal width. 
    // Total width is based on the widest image or a fixed logical width?
    // Strategy: Fix a "reference width" (e.g., 1000px or max width of any image) and divide by columns.
    // Let's use the average width of images * columns as a heuristic for canvas width, but safer to just use max width.
    const maxImgWidth = Math.max(...loadedImages.map(i => i.width));
    // Each column width
    const colWidth = maxImgWidth; // Simple strategy: each cell is wide enough for the widest image
    
    // Actually, improved Grid logic:
    // Define total content width = (maxImgWidth * cols) is too huge if images vary.
    // Let's scale images to fit into the column width.
    const effectiveColWidth = scaleToFit ? 
        (loadedImages.reduce((acc, curr) => acc + curr.width, 0) / loadedImages.length) // avg width
        : Math.max(...loadedImages.map(i => i.width));

    const totalContentWidth = (effectiveColWidth * cols) + (gap * (cols - 1));
    canvasWidth = totalContentWidth + (padding * 2);

    let currentX = padding;
    let currentY = padding;
    let rowMaxHeight = 0;

    loadedImages.forEach((img, index) => {
      const colIndex = index % cols;
      
      // New Row
      if (colIndex === 0 && index !== 0) {
        currentX = padding;
        currentY += rowMaxHeight + gap;
        rowMaxHeight = 0;
      }

      // Calculate dimensions for this cell
      let drawW = img.width;
      let drawH = img.height;

      if (scaleToFit) {
         // Scale to fill column width
         const scale = effectiveColWidth / img.width;
         drawW = effectiveColWidth;
         drawH = img.height * scale;
      } else {
         // Center in column if smaller?
         // For now keep original, just ensure it doesn't overflow logically if we enforced a width?
         // Without scaleToFit in Grid, grid is messy. We'll trust user or centering.
      }

      positions.push({
        x: currentX + (scaleToFit ? 0 : (effectiveColWidth - drawW) / 2),
        y: currentY,
        w: drawW,
        h: drawH,
        img
      });

      rowMaxHeight = Math.max(rowMaxHeight, drawH);
      currentX += effectiveColWidth + gap;
      
      // Handle last row height for canvas calculation
      if (index === loadedImages.length - 1) {
         canvasHeight = currentY + rowMaxHeight + padding;
      }
    });
    
    // If only one row
    if (loadedImages.length <= cols) {
       canvasHeight = currentY + rowMaxHeight + padding;
    }
  }

  // 2. Draw
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Background
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  // Images
  positions.forEach(p => {
    ctx.save();
    
    if (roundCorners > 0) {
      // Rounded corners clipping
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, roundCorners);
      ctx.clip();
    }

    ctx.drawImage(p.img, p.x, p.y, p.w, p.h);
    ctx.restore();
  });

  return canvas.toDataURL('image/png');
};
