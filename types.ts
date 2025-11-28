export interface UploadedImage {
  id: string;
  file: File;
  url: string; // ObjectURL
  width: number;
  height: number;
}

export type StitchMode = 'vertical' | 'horizontal' | 'grid';

export interface StitchSettings {
  mode: StitchMode;
  columns: number; // Only for grid
  gap: number;
  padding: number;
  backgroundColor: string;
  scaleToFit: boolean; // If true, scales images to match dimensions (uniform width/height)
  roundCorners: number;
}
