declare module 'ezuikit-js' {
  export type PlayerTheme = { footer?: { btnList: { iconId: string; part: 'left' | 'right' }[] } };
  export class EZUIKitPlayer {
    constructor(options: {
      id: string;
      accessToken: string;
      url: string;
      width: number;
      height: number;
      language?: 'en' | 'zh';
      staticPath?: string;
      themeData?: PlayerTheme;
      env?: { domain: string };
      handleError?: (error: unknown) => void;
    });
    destroy(): unknown;
  }
}
