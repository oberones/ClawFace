export {};

import type {
  InitSpeckitProjectRequest,
  InitSpeckitProjectResult,
  InspectProjectFolderRequest,
  InspectProjectFolderResult,
  SelectProjectFolderResult,
} from "./lib/project-workbench-types.ts";

declare global {
  interface Window {
    desktopInfo?: {
      isDesktop: boolean;
      platform?: string;
      versions?: Record<string, string>;
      homeDir?: string;
      workspaceDir?: string;
      beep?: () => Promise<boolean>;
      readImageFile?: (
        filePath: string,
      ) => Promise<{
        ok: boolean;
        error?: string;
        path?: string;
        mimeType?: string;
        size?: number;
        dataUrl?: string;
      }>;
      fetchImageUrl?: (
        url: string,
      ) => Promise<{
        ok: boolean;
        error?: string;
        mimeType?: string;
        size?: number;
        dataUrl?: string;
      }>;
      showImageContextMenu?: (payload: {
        name?: string;
        dataUrl?: string;
        sourcePath?: string;
        x?: number;
        y?: number;
      }) => Promise<{
        ok: boolean;
        error?: string;
      }>;
      setGatewayUrl?: (
        url: string,
      ) => Promise<{
        ok: boolean;
        remote?: boolean;
        candidates?: number;
      }>;
      setFsServerUrl?: (
        url: string,
      ) => Promise<{
        ok: boolean;
        url: string;
      }>;
      selectProjectFolder?: () => Promise<SelectProjectFolderResult>;
      inspectProjectFolder?: (
        payload: InspectProjectFolderRequest,
      ) => Promise<InspectProjectFolderResult>;
      initSpeckitProject?: (
        payload: InitSpeckitProjectRequest,
      ) => Promise<InitSpeckitProjectResult>;
    };
  }
}
