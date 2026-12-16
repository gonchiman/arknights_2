export interface LocalLabNotebookOptions { documentsDirectory?: string }
export function createLocalLabNotebookMiddleware(options?: LocalLabNotebookOptions & { base?: string }): import('vite').Connect.NextHandleFunction
export function localLabNotebookPlugin(options?: LocalLabNotebookOptions): import('vite').Plugin
