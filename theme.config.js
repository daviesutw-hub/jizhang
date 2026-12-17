/**
 * 奶油米白 × 深咖啡。淺色與深色鍵目前使用同一組色票（深色模式之後再做）。
 * @type {const}
 */
const cream = {
  primary: "#5C4331",
  primaryText: "#FCFAF6",
  primaryMuted: "#CDBFAE",
  background: "#F6F1E8",
  surface: "#FCFAF6",
  surfaceAlt: "#EFE8DD",
  foreground: "#2C241E",
  ink: "#2C241E",
  inkSoft: "#6A5D52",
  paper: "#F6F1E8",
  card: "#FCFAF6",
  muted: "#8A7B6C",
  border: "#E7DED0",
  line: "#ECE4D8",
  gold: "#5C4331",
  goldSoft: "#EDE3D4",
  goldSurface: "#F2EBDF",
  goldBorder: "#DCCDB8",
  goldText: "#5C4331",
  success: "#56704F",
  teal: "#56704F",
  greenSoft: "#E6EADC",
  rose: "#A65244",
  roseSoft: "#F2E1DA",
  warning: "#8A6A3A",
  warningSurface: "#F4EBDA",
  warningText: "#7A5A2E",
  error: "#A65244",
  errorSurface: "#F2E1DA",
  errorText: "#94463A",
  input: "#FCFAF6",
  inputBorder: "#E2D8C8",
  neutralSurface: "#EFE8DD",
  neutralBorder: "#E2D8C8",
  chartTrack: "#ECE4D7",
  resultSurface: "#FCFAF6",
  resultBorder: "#E7DED0",
  resultRule: "#ECE4D8",
  insetLight: "#FCFAF6",
  insetDark: "#E2D8C8",
};

const themeColors = Object.fromEntries(Object.entries(cream).map(([key, value]) => [key, { light: value, dark: value }]));

export default { themeColors };
