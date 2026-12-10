export type Contributor = {
  name: string;
  /** GitHub username */
  github?: string;
  /** Non-GitHub profile URL */
  href?: string;
};

export type ContributorGroup = {
  title: string;
  contributors: Contributor[];
};

/** Project leadership, unchanged across releases. */
const PROJECT_LEADERSHIP: Contributor[] = [
  { name: 'Ryan Marten', github: 'ryanmarten' },
  { name: 'Alex Shaw', github: 'alexgshaw' },
  { name: 'Andy Konwinski', github: 'andyk' },
  { name: 'Ludwig Schmidt', github: 'ludwigschmidt' },
];

/** Advisors, unchanged across releases. */
const ADVISORS: Contributor[] = [
  { name: 'Mike Merrill', github: 'TheMikeMerrill' },
  { name: 'Nicholas Carlini', github: 'carlini' },
  { name: 'Gian Segato', github: 'giansegato' },
  { name: 'Jenia Jitsev', github: 'JeniaJitsev' },
  { name: 'Alex Dimakis', github: 'Alex-adim' },
];

/** Task authors and reviewers of Terminal-Bench 3.0. */
const CONTRIBUTORS_3_0: Contributor[] = [
  { name: 'Aaron Feller', github: 'AaronFeller' },
  { name: 'Aaron Schneider', github: 'schneidergithub' },
  { name: 'Alec Madayan', github: 'AlecMadayan' },
  { name: 'Allen Hart', github: 'AllenGrahamHart' },
  { name: 'Andrew Wang', github: 'andrewwangva' },
  { name: 'Anjiang Wei', github: 'Anjiang-Wei' },
  { name: 'Arpandeep Khatua', github: 'akhatua2' },
  { name: 'Atharva Naik', github: 'atharva-naik' },
  { name: 'Ben Feuer', github: 'penfever' },
  { name: 'Benedikt Droste', github: 'bd317' },
  { name: 'Björn Plüster', github: 'bjoernpl' },
  { name: 'Boolean AI', href: 'https://www.boolean.ai/' },
  { name: 'Boxuan Li', github: 'li-boxuan' },
  { name: 'Chaitanya Dwivedi', github: 'chaitanya-dwivedi' },
  { name: 'Chenguang Wang', github: 'wang-research-lab' },
  { name: 'Chris Settles', github: 'neverSettles' },
  { name: 'Christine Sutcliffe', github: 'christicode' },
  { name: 'Dariush Wahdany', github: 'dwahdany' },
  { name: 'David Mortensen', github: 'dmort27' },
  { name: 'David Tivris', github: 'tivris' },
  { name: 'Di Wang', github: 'wdi169286' },
  { name: 'Emmy Liu', github: 'nightingal3' },
  { name: 'gNucleus AI', github: 'gNucleus-AI' },
  { name: 'Hanwen Xing', github: 'harvenstar' },
  { name: 'Haowei Lin', github: 'linhaowei1' },
  { name: 'Harsh Raj', github: 'harshraj172' },
  { name: 'Himanshu Gupta', github: 'him1411' },
  { name: 'Hui Wen Goh', github: 'huiwengoh' },
  { name: 'Irakli Salia', github: 'Isalia20' },
  { name: 'Ivan Bercovich', github: 'ibercovich' },
  { name: 'Ivan Zhang', github: 'EnspikondPlus' },
  { name: 'Ivgeni Segal', github: 'isegal' },
  { name: 'Jaejung Seol', github: 'jaejung-dev' },
  { name: 'Jessie Hu', github: 'huyouare' },
  { name: 'Jiajun Bao', github: 'jasonmusespresso' },
  { name: 'Jialin Ouyang', github: 'j-bagel' },
  { name: 'Jianhong Tu', github: 'JianhongTu' },
  { name: 'Jin-Xiang Zhao', github: 'xiaoxiangmoe' },
  { name: 'Joan Cabezas', github: 'josancamon19' },
  { name: 'Jonas Mueller', github: 'jwmueller' },
  { name: 'Junha Park', github: '0xjunha' },
  { name: 'Justin Bauer', github: 'BauerJustin' },
  { name: 'Karanpartap Singh', href: 'https://karanps.com/' },
  { name: 'Karl Krauth', github: 'k-rl' },
  { name: 'Kelly Buchanan', github: 'ekellbuch' },
  { name: 'Kevin Xiang Li', github: 'AlienKevin' },
  { name: 'Kobe Chen', github: 'kobe0938' },
  { name: 'Kyle Montgomery', github: 'kylemontgomery1' },
  { name: 'Leon Chen', github: 'cliangyu' },
  { name: 'Liam Walsh', github: 'LiamGITZ' },
  { name: 'Lin Shi', github: 'Slimshilin' },
  { name: 'Luyang Kong', github: 'JianBingJuanDaCong' },
  { name: 'Maksim Ivanov', github: 'maks-ivanov' },
  { name: 'Malte Ubl', github: 'cramforce' },
  { name: 'Marianna Nezhurina', github: 'marianna13' },
  { name: 'Michael Yu', href: 'https://michaelc-yu.github.io/' },
  { name: 'Michał Kowalczyk', github: 'mkow' },
  { name: 'Mikhail Liamets', github: 'caffeinatedgaze' },
  { name: 'Namburi Srinath', github: 'NamburiSrinath' },
  { name: 'Nicholas Carlini', github: 'carlini' },
  { name: 'Orfeas Menis', github: 'orfeas-menis' },
  { name: 'Piotr Migdal', github: 'stared' },
  { name: 'Qingquan Bao', github: 'QingquanBao' },
  { name: 'Raj Movva', github: 'rmovva' },
  { name: 'Rishi Desai', github: 'RishiDesai' },
  { name: 'Robert Zhang', github: 'robertzhidealx' },
  { name: 'Roey Ben Chaim', github: 'roeybc' },
  { name: 'Ruiyang Wang', github: 'rynewang' },
  { name: 'Sam Vance', github: 'scvance' },
  { name: 'Samuel Galler', github: 'smgaller' },
  { name: 'Sanyam Satia', github: 'ssatia' },
  { name: 'ScaleAI', github: 'scaleapi' },
  { name: 'Sergey Bogdanik', github: 'srbgd' },
  { name: 'Shengrui Lyu', github: 'shengrui-lyu' },
  { name: 'Sherif Atef', github: 'sherif69-sa' },
  { name: 'Sherry Ruan', github: 'sruan2' },
  { name: 'Shreyas P.', github: 'shreyaspimpalgaonkar' },
  { name: 'Shubham Yadav', github: 'shubham-lica' },
  { name: 'Snorkel AI', github: 'snorkel-ai' },
  { name: 'Stephen Benjamin', github: 'stbenjam' },
  { name: 'Steven Dillmann', github: 'StevenDillmann' },
  { name: 'Steven Feng', href: 'https://styfeng.github.io/' },
  { name: 'Swaroop Mishra', github: 'swarooprm' },
  { name: 'Tommaso Cerruti', github: 'tommasocerruti' },
  { name: 'Tony Kung', github: 'keuw' },
  { name: 'Turing', github: 'TuringEnterprises' },
  { name: 'UniPat AI', href: 'https://unipat.ai/' },
  { name: 'Varun Gangal', href: 'https://vgtomahawk.github.io/' },
  { name: 'Walker Hughes', github: 'walkerhughes' },
  { name: 'Xiangning Lin', github: 'XiangningLin' },
  { name: 'Xiangyi Li', github: 'xdotli' },
  { name: 'Xin Lan', github: 'xinlan-technology' },
  { name: 'Yash Mathur', github: 'mathuryash5' },
  { name: 'Yuming', github: 'cym2018' },
  { name: 'Zengji Tu', github: 'WishingCat' },
  { name: 'Zhuofu Tao', href: 'https://scholar.google.com/citations?hl=en&user=MszI2TAAAAAJ' },
];

/** Thanked in the Terminal-Bench 4.0 release post for task issues, fixes, and fix reviews. */
const NEW_IN_4_0: Contributor[] = [
  { name: 'Bespoke Labs', href: 'https://bespokelabs.ai/' },
  { name: 'Ellamind', href: 'https://www.ellamind.com/' },
  { name: 'Josh Viktorov' },
  { name: 'Sherif Armanyous', github: 'sherifarmanyous-turing' },
  { name: 'Shivank Garg', github: 'shivank-bespokelabs' },
];

/** Thanked in the Terminal-Bench 4.1 release post for task issues, fixes, and fix reviews. */
const NEW_IN_4_1: Contributor[] = [
  { name: 'Aysajan Eziz', github: 'AysajanE' },
  { name: 'Benedikt Stroebl', github: 'benediktstroebl' },
  { name: 'Epoch AI', href: 'https://epoch.ai/' },
  { name: 'Jiaqiang Li', github: 'jqLi1626' },
  { name: 'Lovre Pešut', github: 'rovle' },
  { name: 'Pranay Gupta' },
  { name: 'Preference Model' },
  { name: 'Tokenless' },
];

function byName(a: Contributor, b: Contributor): number {
  return a.name.localeCompare(b.name, 'en', { sensitivity: 'base' });
}

function creditGroups(contributors: Contributor[]): ContributorGroup[] {
  return [
    { title: 'Project Leadership', contributors: PROJECT_LEADERSHIP },
    { title: 'Contributors', contributors: [...contributors].sort(byName) },
    { title: 'Advisors', contributors: ADVISORS },
  ];
}

/** Credits per release. Each release keeps everyone credited in the releases before it. */
export const CONTRIBUTOR_GROUPS_BY_VERSION = {
  '4.1': creditGroups([...CONTRIBUTORS_3_0, ...NEW_IN_4_0, ...NEW_IN_4_1]),
  '4.0': creditGroups([...CONTRIBUTORS_3_0, ...NEW_IN_4_0]),
  '3.0': creditGroups(CONTRIBUTORS_3_0),
} satisfies Record<string, ContributorGroup[]>;

export function contributorHref(contributor: Contributor): string | undefined {
  if (contributor.github) return `https://github.com/${contributor.github}`;
  return contributor.href;
}
