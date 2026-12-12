export interface LocalGraphExportOptions { documentsDirectory?: string }
export function createLocalGraphExportMiddleware(options?: LocalGraphExportOptions & { base?: string }): import('vite').Connect.NextHandleFunction
export function localGraphExportPlugin(options?: LocalGraphExportOptions): import('vite').Plugin
