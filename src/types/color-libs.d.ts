declare module 'nice-color-palettes' {
  const palettes: string[][];
  export default palettes;
}

declare module '@catppuccin/palette' {
  export type FlavorName = 'latte' | 'frappe' | 'macchiato' | 'mocha';
  export type AccentName =
    | 'rosewater'
    | 'flamingo'
    | 'pink'
    | 'mauve'
    | 'red'
    | 'maroon'
    | 'peach'
    | 'yellow'
    | 'green'
    | 'teal'
    | 'sky'
    | 'sapphire'
    | 'blue'
    | 'lavender';

  export interface CatppuccinColorFormat {
    hex: string;
    rgb: { r: number; g: number; b: number };
    hsl: { h: number; s: number; l: number };
  }

  export interface CatppuccinFlavor {
    name: string;
    dark: boolean;
    colors: Record<string, CatppuccinColorFormat>;
  }

  export const flavors: Record<FlavorName, CatppuccinFlavor>;
}
