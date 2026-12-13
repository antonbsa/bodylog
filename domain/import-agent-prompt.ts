/** The request that tells an agent to turn the user's spreadsheet into an import CSV; `formatSource` completes "Follow the instructions ..." with where the format lives (for example "at <url>"). */
export function buildImportAgentPrompt(formatSource: string): string {
  return `I want to import my measurement history into BodyLog. Follow the instructions ${formatSource} to convert the spreadsheet I'm about to send you into a CSV file. Extract only the data the format describes and don't invent values. Don't ask me anything during the conversion: whatever doesn't fit is left out. Give me back the file so I can import it in Settings, along with the list of what was ignored.`
}
