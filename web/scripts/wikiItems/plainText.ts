/** Stats as the rest of the site writes them, by the name of their icon on the wiki. */
const STATS: Record<string, string> = {
  Strength: 'STR',
  Dexterity: 'DEX',
  Constitution: 'CON',
  Intelligence: 'INT',
  Speed: 'SPD',
  Charisma: 'CHA',
  Luck: 'LCK',
};

/** The name of an icon from that of its file, such as `UI_Holy Shield_Icon.svg` or `Stat Speed.svg`. */
function iconName(file: string): string {
  const name = file.replace(/\.\w+$/, '').replace(/^(UI|STATUS|Stat)[ _]|[ _]Icon$|\d+$/g, '').replaceAll('_', ' ');
  return name === 'Random' ? 'random stat' : (STATS[name] ?? name);
}

/** Turns a piece of a wiki page into plain text, with the names of icons in their place. */
export function plainText(wikitext: string): string {
  return wikitext
    .replace(/<span[^>]*color: transparent[^>]*>[^<]*<\/span>/g, '') // Copies of an icon's name, for selecting text.
    .replace(/\[\[File:([^|\]]+)[^\]]*\]\]/g, (_, file: string) => iconName(file))
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\s*<br\s*\/?>\s*/g, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;|[^\S\n]+/g, ' ')
    .replaceAll('&amp;', '&')
    .replace(/ ?\n\s*/g, '\n')
    // Slips on the wiki: "+6Shield", "+2 CHA,-1 SPD" and "+2 CON -1 CHA".
    .replace(/([+-]\d+)(?=[A-Z][a-z])/g, '$1 ')
    .replace(/,(?=[+-]\d)|(?<=\b[A-Z]{3})(?= [+-]\d)/g, (comma) => (comma ? ', ' : ','))
    .trim();
}
