export interface DiagramNode {
  label: string;
  detail?: string;
  tone: 'neutral' | 'active' | 'borrow' | 'moved' | 'error';
}

export interface DiagramLane {
  label: string;
  nodes: DiagramNode[];
}

export interface DemoStep {
  title: string;
  description: string;
  code: string;
  activeLine: number;
  lanes: DiagramLane[];
}

export interface Question {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  minutes: number;
  steps: DemoStep[];
  questions: Question[];
}

export interface Chapter {
  id: string;
  title: string;
  description: string;
  icon: string;
  lessons: Lesson[];
}

const node = (label: string, tone: DiagramNode['tone'] = 'neutral', detail?: string): DiagramNode =>
  ({ label, tone, detail });
const lane = (label: string, ...nodes: DiagramNode[]): DiagramLane => ({ label, nodes });
const step = (
  title: string, description: string, code: string, activeLine: number, ...lanes: DiagramLane[]
): DemoStep => ({ title, description, code, activeLine, lanes });
const quiz = (prompt: string, options: string[], answer: number, explanation: string): Question =>
  ({ prompt, options, answer, explanation });

const compileSource = `fn main() {
    let total: u32 = 6 * 7;
    println!("{total}");
}`;

const stackSource = `fn double(n: i32) -> i32 {
    let result = n * 2;
    result
}

fn main() {
    let answer = double(21);
    println!("{answer}");
}`;

const heapSource = `let mut data = Vec::with_capacity(2);
data.push(10);
data.push(20);
data.push(30);`;

const moveSource = `let a = String::from("rust");
let b = a;
println!("{b}");
// println!("{a}"); // E0382`;

const copySource = `let a = 42;
let b = a;

let original = String::from("rust");
let replica = original.clone();`;

const dropSource = `let outside = String::from("reste");
{
    let inside = String::from("part");
    println!("{inside}");
}
println!("{outside}");`;

const sharedSource = `fn size(text: &String) -> usize {
    text.len()
}

let name = String::from("Rust");
let first = &name;
let second = &name;
let total = size(first) + size(second);
println!("{name} : {total}");`;

const mutableSource = `let mut word = String::from("ru");
let view = &mut word;
view.push_str("st");
// println!("{word}"); // conflit ici
view.push('!');
println!("{word}");`;

const sliceSource = `let source = String::from("étoile");
let first = &source[0..2];
let rest = &source[2..];
// let broken = &source[0..1];`;

const execution: Chapter = {
  id: 'execution',
  title: 'Du code à la machine',
  description: 'Suis le trajet du code jusqu’à l’exécution et repère les données en mémoire.',
  icon: 'cpu',
  lessons: [
    {
      id: 'source-executable',
      title: 'Du source à l’exécutable',
      description: 'Observe le passage des types vérifiés aux instructions exécutées.',
      minutes: 3,
      steps: [
        step('Lire le programme', 'Cargo lance rustc. Le compilateur donne une structure au texte.', compileSource, 1,
          lane('Compilation', node('main.rs'), node('rustc', 'active', 'analyse du source'), node('structure', 'neutral', 'syntaxe'))),
        step('Vérifier les types', 'rustc vérifie que le calcul produit le type attendu par total.', compileSource, 2,
          lane('Types', node('6 × 7', 'neutral', 'expression'), node('u32', 'active', 'entier non signé'), node('total', 'neutral', 'type validé'))),
        step('Lancer l’exécutable', 'Le processeur exécute les instructions générées. Le programme écrit 42.', compileSource, 3,
          lane('Exécution', node('exécutable', 'neutral', 'code machine'), node('processeur', 'active'), node('42', 'active', 'sortie standard'))),
      ],
      questions: [
        quiz('À quel moment Rust détecte un type incompatible ?', ['Pendant la compilation', 'À chaque affichage', 'Après la fermeture du programme'], 0,
          'rustc vérifie les contraintes de types avant de produire un nouvel exécutable.'),
        quiz('Quel outil compile le code Rust ?', ['Le processeur', 'rustc', 'Le terminal'], 1,
          'Cargo orchestre la construction et demande à rustc de compiler les sources.'),
        quiz('Qu’exécute le processeur après la compilation ?', ['Le fichier main.rs', 'Le texte de Cargo.toml', 'Les instructions machine générées'], 2,
          'Le binaire contient les instructions adaptées à la cible de compilation.'),
      ],
    },
    {
      id: 'pile-appels',
      title: 'Visualiser la pile d’appels',
      description: 'Entre dans une fonction et regarde sa zone de travail disparaître au retour.',
      minutes: 3,
      steps: [
        step('Entrer dans double', 'Dans ce modèle, l’appel ajoute un cadre sur la pile. Il contient le paramètre n.', stackSource, 7,
          lane('Pile d’appels', node('main', 'neutral', 'appelant'), node('double', 'active', 'n = 21'))),
        step('Calculer le résultat', 'Le cadre de double sert de zone de travail pendant l’appel.', stackSource, 2,
          lane('Cadre de double', node('n = 21'), node('× 2', 'active'), node('result = 42'))),
        step('Rendre la main', 'Le résultat arrive dans main. Le cadre de double est retiré.', stackSource, 8,
          lane('Pile d’appels', node('double', 'moved', 'cadre retiré'), node('main', 'active', 'answer = 42'))),
      ],
      questions: [
        quiz('Quel cadre reste actif après le retour de double ?', ['double', 'main', 'Tout le programme est terminé'], 1,
          'double rend son résultat à main, qui poursuit son exécution.'),
        quiz('À quoi sert le cadre d’un appel dans ce modèle ?', ['À stocker toutes les allocations du programme', 'À compiler la fonction', 'À représenter les données propres à l’appel'], 2,
          'Un cadre fournit une zone de travail à l’appel. Le compilateur peut optimiser son stockage réel.'),
        quiz('Si double appelait une autre fonction, où apparaîtrait son cadre ?', ['Au-dessus de celui de double', 'Sous celui de main', 'À la place de celui de double'], 0,
          'Le dernier appel s’ajoute au sommet de la pile, puis se retire en premier à son retour.'),
      ],
    },
    {
      id: 'vecteur-tas',
      title: 'Suivre un vecteur sur le tas',
      description: 'Distingue les métadonnées du Vec et le tampon qui contient ses éléments.',
      minutes: 4,
      steps: [
        step('Réserver un tampon', 'data garde l’adresse, la longueur et la capacité du tampon.', heapSource, 1,
          lane('Variable', node('data', 'active', 'longueur 0'), node('adresse', 'borrow')),
          lane('Tas', node('tampon', 'active', 'capacité ≥ 2'), node('slots libres'))),
        step('Remplir deux cases', 'Les deux valeurs deviennent accessibles. La capacité réservée suffit.', heapSource, 3,
          lane('Variable', node('data', 'active', 'longueur 2'), node('même tampon', 'borrow')),
          lane('Tas', node('case 0', 'active', '10'), node('case 1', 'active', '20'))),
        step('Agrandir si besoin', 'Si la capacité vaut 2, le troisième push agrandit le tampon et peut changer son adresse.', heapSource, 4,
          lane('Variable', node('data', 'active', 'longueur 3'), node('adresse actuelle', 'borrow')),
          lane('Tas', node('10'), node('20'), node('30', 'active'))),
      ],
      questions: [
        quiz('Que mesure la longueur d’un Vec ?', ['Le nombre de cases réservées', 'L’adresse du tampon', 'Le nombre d’éléments présents'], 2,
          'La longueur compte les éléments accessibles. La capacité compte les cases réservées.'),
        quiz('Où sont stockés les éléments de ce Vec ?', ['Dans son tampon sur le tas', 'Dans le texte source', 'Dans le champ de longueur'], 0,
          'La variable contient les métadonnées du Vec, dont l’adresse de son tampon alloué sur le tas.'),
        quiz('Quand un push peut-il déplacer le tampon ?', ['À chaque lecture', 'Quand la capacité est épuisée', 'Quand le nombre ajouté est pair'], 1,
          'Si le tampon doit grandir, une allocation à une autre adresse peut être nécessaire.'),
      ],
    },
  ],
};

const ownership: Chapter = {
  id: 'possession',
  title: 'Possession',
  description: 'Suis la responsabilité d’une valeur, de son allocation à sa libération.',
  icon: 'layers',
  lessons: [
    {
      id: 'deplacement',
      title: 'Déplacer une valeur',
      description: 'Observe ce qui arrive à une String quand elle change de propriétaire.',
      minutes: 3,
      steps: [
        step('Créer la String', 'a possède la String et son tampon.', moveSource, 1,
          lane('Variables', node('a', 'active', 'propriétaire')),
          lane('Tas', node('tampon', 'neutral', 'r u s t'))),
        step('Transférer la possession', 'L’affectation rend b propriétaire. Les octets de la chaîne restent dans le même tampon.', moveSource, 2,
          lane('Variables', node('a', 'moved', 'déplacée'), node('b', 'active', 'propriétaire')),
          lane('Tas', node('même tampon', 'active', 'r u s t'))),
        step('Tester l’ancien nom', 'Cette lecture de a déclenche une erreur de compilation après le déplacement.',
          moveSource.replace('// println!("{a}");', 'println!("{a}");'), 4,
          lane('Vérification', node('a', 'moved'), node('lecture', 'error', 'E0382')),
          lane('Valeur disponible', node('b', 'active'), node('tampon', 'neutral', 'r u s t'))),
      ],
      questions: [
        quiz('Qui possède la chaîne après let b = a ?', ['a et b', 'b', 'a'], 1,
          'L’affectation déplace la valeur vers b. b récupère la responsabilité de libérer le tampon.'),
        quiz('Le déplacement recopie-t-il les octets du tampon ?', ['Oui, dans un nouveau tampon', 'Oui, dans a', 'Les octets restent dans le même tampon'], 2,
          'Les métadonnées changent de propriétaire. Le tampon d’origine reste associé à la String.'),
        quiz('Que fait rustc à la lecture de a après le déplacement ?', ['Il signale l’usage après déplacement', 'Il affiche une chaîne vide', 'Il recrée a'], 0,
          'a a déjà transmis sa valeur à b. Une lecture de a est donc rejetée à la compilation.'),
      ],
    },
    {
      id: 'copy-clone',
      title: 'Distinguer Copy et Clone',
      description: 'Compare la copie implicite d’un entier et le clonage explicite d’une String.',
      minutes: 4,
      steps: [
        step('Copier un entier', 'Le type de a implémente Copy. b reçoit la même valeur et a reste utilisable.', copySource, 2,
          lane('Valeurs', node('a', 'active', '42'), node('copie implicite'), node('b', 'active', '42'))),
        step('Cloner une chaîne', 'clone crée une String indépendante avec son propre tampon.', copySource, 5,
          lane('Premier tampon', node('original', 'active'), node('r u s t')),
          lane('Second tampon', node('replica', 'active'), node('r u s t'))),
      ],
      questions: [
        quiz('Quel trait autorise la copie implicite d’un entier ?', ['Clone', 'Drop', 'Copy'], 2,
          'Copy autorise la duplication de la valeur lors d’une affectation ou d’un passage par valeur.'),
        quiz('Que fait original.clone() pour une String non vide ?', ['Il déplace original', 'Il produit une String avec son propre tampon', 'Il renvoie une référence vers original'], 1,
          'Pour String, clone duplique les octets dans un tampon indépendant.'),
        quiz('Combien de noms restent utilisables après let b = a avec a entier ?', ['Deux', 'Un', 'Zéro'], 0,
          'Le type entier implémente Copy. L’affectation conserve la valeur de a.'),
      ],
    },
    {
      id: 'drop',
      title: 'Libérer une valeur avec Drop',
      description: 'Repère à quel moment le tampon d’une String est libéré.',
      minutes: 3,
      steps: [
        step('Entrer dans un bloc', 'Les deux String vivent dans des portées différentes.', dropSource, 3,
          lane('Portée externe', node('outside', 'active'), node('tampon', 'neutral', 'reste')),
          lane('Bloc interne', node('inside', 'active'), node('tampon', 'neutral', 'part'))),
        step('Sortir du bloc', 'inside arrive en fin de portée. Rust exécute son destructeur et libère son tampon.', dropSource, 5,
          lane('Bloc interne', node('inside', 'moved', 'fin de portée'), node('Drop'), node('tampon', 'moved', 'libéré')),
          lane('Portée externe', node('outside', 'active'), node('tampon', 'neutral', 'reste'))),
        step('Continuer à l’extérieur', 'outside reste disponible jusqu’à la fin de sa propre portée.', dropSource, 6,
          lane('Portée externe', node('outside', 'active'), node('lecture'), node('reste', 'active'))),
      ],
      questions: [
        quiz('Quel tampon est libéré en premier ?', ['Celui de inside', 'Celui de outside', 'Les deux ensemble'], 0,
          'Le bloc interne se termine avant la portée externe. inside y est détruite à sa fermeture.'),
        quiz('Qui déclenche la destruction automatique d’une String locale ?', ['Le terminal à chaque affichage', 'Le code généré par le compilateur', 'Une pause du programme'], 1,
          'Le compilateur prévoit l’appel du destructeur quand la valeur atteint sa fin de portée.'),
        quiz('La dernière ligne peut-elle lire outside ?', ['Seulement après un clone', 'Seulement dans le bloc interne', 'Oui, outside est encore dans sa portée'], 2,
          'outside appartient à la portée externe, qui se poursuit après la fermeture du bloc interne.'),
      ],
    },
  ],
};

const borrowing: Chapter = {
  id: 'emprunts',
  title: 'Emprunts',
  description: 'Fais circuler l’accès aux données en gardant un seul propriétaire.',
  icon: 'git-branch',
  lessons: [
    {
      id: 'references-partagees',
      title: 'Partager des références',
      description: 'Fais lire la même valeur à plusieurs endroits.',
      minutes: 3,
      steps: [
        step('Créer deux références', 'first et second empruntent la même String en lecture.', sharedSource, 7,
          lane('Accès en lecture', node('first', 'borrow'), node('second', 'borrow')),
          lane('Propriété', node('name', 'active'), node('tampon', 'neutral', 'Rust'))),
        step('Passer une référence', 'size lit la longueur. La propriété de la String reste dans name.', sharedSource, 8,
          lane('Appel', node('first', 'borrow'), node('size'), node('4', 'active')),
          lane('Appel', node('second', 'borrow'), node('size'), node('4', 'active'))),
        step('Relire le propriétaire', 'name reste accessible. Les deux appels ont lu le même tampon.', sharedSource, 9,
          lane('Sortie', node('name', 'active', 'Rust'), node('total', 'active', '8'))),
      ],
      questions: [
        quiz('Deux références partagées peuvent-elles désigner la même valeur ?', ['Oui, elles peuvent être lues en même temps', 'Seulement si chacune possède un clone', 'Seulement si la valeur est un entier'], 0,
          'Les références partagées permettent à plusieurs lecteurs d’accéder à la même String.'),
        quiz('À qui appartient la String après size(first) ?', ['À size', 'À first', 'À name'], 2,
          'size reçoit une référence, donc name conserve la possession de la String.'),
        quiz('Que vaut total ?', ['4', '8', '0'], 1,
          'Les deux lectures de la même chaîne ASCII donnent 4. La somme donne 8.'),
      ],
    },
    {
      id: 'reference-mutable',
      title: 'Obtenir un accès exclusif',
      description: 'Visualise quand une référence mutable peut écrire et pourquoi un autre accès est rejeté.',
      minutes: 4,
      steps: [
        step('Prendre un accès exclusif', 'view peut modifier la String empruntée à word.', mutableSource, 2,
          lane('Accès', node('view', 'borrow', '&mut String'), node('word', 'active', 'tampon : ru'))),
        step('Repérer le conflit', 'La lecture de word à cet endroit chevauche l’usage futur de view.',
          mutableSource.replace('// println!("{word}");', 'println!("{word}");'), 4,
          lane('Accès actifs', node('lecture de word', 'error', 'conflit E0502'), node('view', 'borrow', 'encore utilisé ligne 5')),
          lane('Tas', node('tampon', 'active', 'rust'))),
        step('Réutiliser le propriétaire', 'Après le dernier push, l’emprunt prend fin et le programme peut lire word.', mutableSource, 6,
          lane('Accès', node('view', 'moved', 'dernier usage passé'), node('word', 'active', 'rust!'))),
      ],
      questions: [
        quiz('Quel accès view possède-t-il pendant son emprunt ?', ['Un accès partagé', 'Un accès mutable exclusif', 'La possession de word'], 1,
          'Une référence &mut donne un accès exclusif à la valeur empruntée pour la durée de cet emprunt.'),
        quiz('Pourquoi l’affichage intermédiaire de word déclenche-t-il une erreur ?', ['println! accepte seulement des nombres', 'La chaîne est trop longue', 'La lecture de word chevauche l’emprunt mutable'], 2,
          'La ligne suivante utilise toujours view. Rust empêche donc l’accès concurrent à la même valeur dans cette zone du code.'),
        quiz('Quand word redevient-il lisible ici ?', ['Après la dernière utilisation de view', 'Seulement quand le bloc se termine', 'Après un clone de view'], 0,
          'L’analyse des usages permet de terminer cet emprunt après le dernier push via view.'),
      ],
    },
    {
      id: 'tranches-utf8',
      title: 'Découper une chaîne en UTF-8',
      description: 'Repère les frontières d’octets qui permettent de former un &str.',
      minutes: 4,
      steps: [
        step('Voir les octets', 'En UTF-8, é occupe deux octets. Les indices d’une String désignent des positions d’octets.', sliceSource, 1,
          lane('Début du tampon', node('0', 'active', 'C3'), node('1', 'active', 'A9'), node('2', 'neutral', '74 : t'))),
        step('Emprunter une tranche', '0..2 couvre les octets de é. La tranche emprunte le tampon de source.', sliceSource, 2,
          lane('Tranche', node('first', 'borrow', '&str'), node('0..2', 'active', 'borne haute exclue'), node('é', 'active', '2 octets'))),
        step('Couper un caractère', '0..1 s’arrête au milieu de é. Cet indexage déclenche une panique à l’exécution.',
          sliceSource.replace('// let broken', 'let broken'), 4,
          lane('Tranche invalide', node('0', 'neutral', 'frontière valide'), node('1', 'error', 'milieu de é'), node('panic', 'error'))),
      ],
      questions: [
        quiz('Que contient &source[2..] pour "étoile" ?', ['toile', 'ile', 'é'], 0,
          'é prend les deux premiers octets. La tranche commence au t et continue jusqu’à la fin.'),
        quiz('Quel est le type de first ?', ['String', '&str', 'char'], 1,
          'first est une tranche de chaîne empruntée. Elle contient une référence et une longueur en octets.'),
        quiz('Comment obtenir une Option pour une plage d’octets possiblement invalide ?', ['Index avec [0..1]', 'Appeler clone()', 'Appeler source.get(0..1)'], 2,
          'get renvoie None si la plage est hors limites ou coupe un caractère UTF-8.'),
      ],
    },
  ],
};

const danglingSource = `let view;
{
    let word = String::from("rust");
    view = &word;
}
println!("{view}"); // E0597`;

const lastUseSource = `let mut word = String::from("rust");
let view = &word;
println!("{view}");
word.push('!');
println!("{word}");
// println!("{view}"); // E0502`;

const lifetimeSource = `fn choose<'a>(left: &'a str, right: &'a str, first: bool) -> &'a str {
    if first { left } else { right }
}

let stable = String::from("rust");
{
    let temporary = String::from("c");
    let selected = choose(&stable, &temporary, true);
    println!("{selected}");
}`;

const optionSource = `let scores = [4, 7];
let hit = scores.get(1).copied();
match hit {
    Some(n) => println!("{n}"),
    None => println!("Absent"),
}`;

const resultSource = `fn parse_next(text: &str) -> Result<u16, std::num::ParseIntError> {
    let n: u8 = text.parse()?;
    Ok(u16::from(n) + 1)
}

let next = parse_next("41");`;

const traitSource = `trait Measure { fn value(&self) -> u32; }
struct Sensor(u32);
impl Measure for Sensor {
    fn value(&self) -> u32 { self.0 }
}
fn read<T: Measure>(x: &T) -> u32 { x.value() }
fn read_dyn(x: &dyn Measure) -> u32 { x.value() }

let sensor = Sensor(42);
let a = read(&sensor);
let b = read_dyn(&sensor);`;

const channelSource = `let (tx, rx) = std::sync::mpsc::channel();
let worker = std::thread::spawn(move || {
    tx.send(42).unwrap();
});
let result = rx.recv().unwrap();
worker.join().unwrap();`;

const mutexSource = `use std::sync::{Arc, Mutex};
let counter = Arc::new(Mutex::new(0));
let other = Arc::clone(&counter);
let worker = std::thread::spawn(move || {
    *other.lock().unwrap() += 1;
});
worker.join().unwrap();
let value = *counter.lock().unwrap();`;

const futureSource = `async fn load() -> u32 {
    tokio::time::sleep(std::time::Duration::from_secs(1)).await;
    42
}

let future = load();
let total = future.await;`;

const lifetimes: Chapter = {
  id: 'durees-vie',
  title: 'Durées de vie',
  description: 'Suis les contraintes qui gardent les références valides.',
  icon: 'clock',
  lessons: [
    {
      id: 'reference-invalide',
      title: 'Repérer une référence invalide',
      description: 'Superpose la vie de la valeur et le dernier accès prévu.',
      minutes: 3,
      steps: [
        step('Emprunter dans le bloc', 'À cet endroit, word est encore disponible.', danglingSource, 4,
          lane('Valeur', node('word', 'active', 'bloc interne'), node('tampon', 'neutral', 'rust')),
          lane('Référence', node('view', 'borrow'), node('&word', 'borrow'))),
        step('Sortir du bloc', 'La String serait détruite à la fermeture du bloc. view est déclarée à l’extérieur.', danglingSource, 5,
          lane('Valeur', node('word', 'moved', 'fin de portée'), node('tampon', 'moved', 'libération prévue')),
          lane('Référence', node('view', 'borrow', 'déclarée à l’extérieur'))),
        step('Comparer au dernier usage', 'rustc rejette cet exemple car l’affichage exige que word vive encore ici.', danglingSource, 6,
          lane('Vérification', node('fin de word', 'moved', 'ligne 5'), node('lecture de view', 'error', 'ligne 6'), node('E0597', 'error'))),
      ],
      questions: [
        quiz('Quelle valeur se termine trop tôt ?', ['Le résultat de println!', 'La String word', 'Le bloc externe'], 1,
          'word est créée dans le bloc interne, qui se termine avant la lecture de view.'),
        quiz('Quel changement rend cet exemple valide en conservant une référence ?', ['Afficher view avant la sortie du bloc', 'Rendre view mutable', 'Annoter view avec une durée statique'], 0,
          'L’affichage dans le bloc déplace le dernier usage à un moment où word est encore en vie.'),
        quiz('À quel moment Rust signale-t-il ce problème ?', ['Lors du premier affichage', 'Après avoir exécuté le bloc', 'Pendant la compilation'], 2,
          'Le compilateur vérifie que la valeur d’origine reste disponible pour chaque utilisation de la référence.'),
      ],
    },
    {
      id: 'dernier-usage',
      title: 'Trouver le dernier usage',
      description: 'Observe comment une référence cesse d’emprunter avant la fin d’un bloc.',
      minutes: 4,
      steps: [
        step('Ouvrir un emprunt partagé', 'view lit la String via une référence.', lastUseSource, 2,
          lane('Emprunt', node('view', 'borrow', '&String'), node('word', 'active', 'rust'))),
        step('Situer le dernier usage', 'Dans le programme actuel, l’affichage de la ligne 3 est le dernier usage de view.', lastUseSource, 3,
          lane('Temps', node('création', 'borrow', 'ligne 2'), node('dernière lecture', 'active', 'ligne 3'), node('emprunt terminé', 'moved'))),
        step('Écrire après l’emprunt', 'push est autorisé. Une lecture de view en ligne 6 prolongerait l’emprunt et créerait un conflit.', lastUseSource, 4,
          lane('Programme actuel', node('emprunt terminé', 'moved'), node("push('!')", 'active')),
          lane('Ligne 6 réactivée', node('emprunt prolongé', 'borrow'), node("push('!')", 'error', 'conflit'))),
      ],
      questions: [
        quiz('Quelle ligne marque le dernier usage de view dans le programme actuel ?', ['La ligne 3', 'La ligne 4', 'La ligne 6'], 0,
          'La ligne 6 est un commentaire. La seule lecture de view se fait à la ligne 3.'),
        quiz('Pourquoi push est-il autorisé ?', ['L’appel duplique word', 'L’emprunt partagé se termine avant la mutation', 'push accepte plusieurs emprunts du tampon'], 1,
          'L’analyse des usages laisse la référence cesser son emprunt après la dernière lecture.'),
        quiz('Que change une lecture de view après push ?', ['Elle efface le point d’exclamation', 'Elle reconstruit word', 'Elle force l’emprunt partagé à couvrir la mutation'], 2,
          'La référence reste nécessaire jusqu’à cette lecture. La mutation intermédiaire devient incompatible avec l’emprunt.'),
      ],
    },
    {
      id: 'contrat-lifetime',
      title: 'Lire un contrat de durée de vie',
      description: 'Découvre comment une signature relie la sortie à ses entrées.',
      minutes: 5,
      steps: [
        step('Lire la relation', 'La signature relie la sortie aux deux entrées avec le même paramètre de durée de vie.', lifetimeSource, 1,
          lane('Contrat', node("left: &'a str", 'borrow'), node("right: &'a str", 'borrow'), node("sortie: &'a str", 'active'))),
        step('Choisir à l’exécution', 'Le booléen décide quelle référence est renvoyée.', lifetimeSource, 2,
          lane('Choix', node('first'), node('left ou right', 'borrow'), node('référence renvoyée', 'active'))),
        step('Délimiter l’usage', 'La sortie peut être utilisée pendant une durée compatible avec les deux entrées. Ici, temporary borne cet usage.', lifetimeSource, 9,
          lane('Entrées', node('stable', 'active', 'portée externe'), node('temporary', 'borrow', 'bloc interne')),
          lane('Sortie', node('selected', 'active', 'dans le bloc'), node('fin du bloc', 'moved'))),
      ],
      questions: [
        quiz("Que relie 'a dans cette signature ?", ['La taille des chaînes', 'Leurs adresses exactes', 'La validité des entrées et de la sortie'], 2,
          "Le paramètre 'a décrit la zone d’utilisation où les références d’entrée garantissent la validité de la sortie."),
        quiz('Pourquoi selected est-il affiché dans le bloc de temporary ?', ['Une String doit être affichée dans son bloc', 'La signature impose la validité des deux entrées', 'println! détruit stable'], 1,
          'La signature permet à la fonction de renvoyer l’une des deux références. Le compilateur vérifie la validité de chacune.'),
        quiz('Est-ce que cette annotation prolonge la vie de temporary ?', ['Sa portée reste la même', 'Elle vit désormais aussi longtemps que stable', 'Elle vit jusqu’à la fin du programme'], 0,
          'Une annotation décrit une contrainte vérifiée par le compilateur. La destruction suit toujours la portée de la valeur.'),
      ],
    },
  ],
};

const types: Chapter = {
  id: 'types',
  title: 'Types et abstractions',
  description: 'Explore les cas possibles d’une valeur et la façon de choisir son comportement.',
  icon: 'box',
  lessons: [
    {
      id: 'option-match',
      title: 'Traiter une absence avec Option',
      description: 'Suis les deux chemins d’un enum à travers match.',
      minutes: 3,
      steps: [
        step('Trouver une valeur', 'get(1) produit Some(&7), puis copied transforme la référence en entier.', optionSource, 2,
          lane('Accès', node('indice 1'), node('Some(&7)', 'borrow'), node('Some(7)', 'active'))),
        step('Extraire la donnée', 'match choisit la branche Some et rend son entier disponible sous le nom n.', optionSource, 4,
          lane('Branche', node('Some(7)', 'active'), node('n = 7'), node('affiche 7', 'active'))),
        step('Traiter une absence', 'L’indice 5 est hors limites. get renvoie None et match suit la seconde branche.',
          optionSource.replace('get(1)', 'get(5)'), 5,
          lane('Branche', node('indice 5'), node('None', 'moved'), node('affiche Absent', 'active'))),
      ],
      questions: [
        quiz('Que renvoie get quand l’indice est hors limites ?', ['None', 'Un zéro', 'Some contenant la dernière valeur'], 0,
          'get encode l’absence dans la variante None. Le tableau reste intact.'),
        quiz('Quel type a hit après copied ?', ['Option<&i32>', 'Option<i32>', 'i32'], 1,
          'copied transforme un Option de référence en Option de valeur pour un type qui implémente Copy.'),
        quiz('Que se passe-t-il si on retire uniquement la branche None ?', ['Elle est ajoutée automatiquement', 'Le compilateur remplace None par Some(0)', 'Le compilateur signale un match incomplet'], 2,
          'Un match doit couvrir toutes les variantes possibles, par des branches explicites ou un motif générique.'),
      ],
    },
    {
      id: 'result-question',
      title: 'Propager une erreur avec ?',
      description: 'Choisis une entrée valide puis une entrée invalide et compare le chemin suivi.',
      minutes: 4,
      steps: [
        step('Convertir le texte', 'Avec "41", parse produit Ok(41). Le ? en extrait la valeur.', resultSource, 2,
          lane('Conversion', node('"41"'), node('Ok(41)', 'active'), node('n = 41'))),
        step('Poursuivre le calcul', 'parse_next additionne 1 et renvoie Ok(42).', resultSource, 3,
          lane('Retour', node('41'), node('+ 1', 'active'), node('Ok(42)', 'active'))),
        step('Sortir tôt en cas d’erreur', 'Avec une entrée invalide, ? renvoie l’erreur à l’appelant et saute l’addition.',
          resultSource.replace('"41"', '"rust"'), 2,
          lane('Retour anticipé', node('"rust"'), node('Err', 'error', 'ParseIntError'), node('appelant', 'active'))),
      ],
      questions: [
        quiz('Quelle valeur reçoit n si parse renvoie Ok(41) ?', ['Ok(41)', '41', 'None'], 1,
          'Sur le chemin de réussite, ? extrait le contenu de Ok pour la suite du calcul.'),
        quiz('Que reçoit l’appelant quand parse échoue ici ?', ['Err contenant l’erreur de conversion', 'Le nombre 0', 'Une chaîne vide'], 0,
          'Sur le chemin d’erreur, ? quitte parse_next avec Err et l’erreur de conversion.'),
        quiz('À qui le ? renvoie-t-il l’erreur ?', ['Au système d’exploitation', 'À println!', 'À l’appelant de parse_next'], 2,
          'Le retour anticipé concerne la fonction qui contient le ?. La décision suivante appartient à son appelant.'),
      ],
    },
    {
      id: 'traits-dispatch',
      title: 'Comparer génériques et dyn',
      description: 'Vois comment Rust choisit l’implémentation d’une méthode de trait.',
      minutes: 5,
      steps: [
        step('Associer un type à un contrat', 'Sensor implémente Measure et indique ce que value doit renvoyer.', traitSource, 4,
          lane('Trait', node('Measure'), node('Sensor', 'active'), node('value()', 'active', 'self.0'))),
        step('Résoudre un appel générique', 'Pour read(&sensor), le type concret Sensor est connu à la compilation.', traitSource, 10,
          lane('Appel statique', node('read::<Sensor>', 'active'), node('Sensor::value'), node('42', 'active'))),
        step('Passer par un objet de trait', 'Avec &dyn Measure, la référence transporte un accès à la donnée et à la table de méthodes.', traitSource, 11,
          lane('Objet de trait', node('&dyn Measure', 'borrow'), node('table de méthodes'), node('Sensor::value', 'active'))),
      ],
      questions: [
        quiz('Pour read(&sensor), quand le type concret est-il déterminé ?', ['Après la fin du programme', 'Quand la méthode renvoie 42', 'À la compilation'], 2,
          'La fonction générique est spécialisée pour le type utilisé à cet appel, ici Sensor.'),
        quiz('Que permet &dyn Measure ?', ['Recevoir une référence à différents types qui implémentent Measure', 'Copier automatiquement les données du capteur', 'Appeler des méthodes absentes du trait'], 0,
          'L’appelant peut fournir différents types concrets via la même interface de trait.'),
        quiz('À quoi sert la table de méthodes lors d’un appel dynamique ?', ['À stocker la valeur 42', 'À sélectionner l’implémentation de value', 'À déduire le type de a au moment de compiler'], 1,
          'Elle contient l’accès à l’implémentation des méthodes du trait pour le type concret visé.'),
      ],
    },
  ],
};

const concurrency: Chapter = {
  id: 'concurrence',
  title: 'Concurrence et async',
  description: 'Fais communiquer des threads et suis une tâche qui se suspend puis reprend.',
  icon: 'workflow',
  lessons: [
    {
      id: 'threads-canaux',
      title: 'Envoyer une valeur à un thread',
      description: 'Suis un message d’un thread à l’autre dans un canal.',
      minutes: 4,
      steps: [
        step('Créer les deux extrémités', 'tx envoie des messages et rx les reçoit.', channelSource, 1,
          lane('Canal', node('tx', 'active', 'émetteur'), node('file'), node('rx', 'active', 'récepteur'))),
        step('Transférer l’émetteur', 'La closure move donne tx au nouveau thread, qui y envoie 42.', channelSource, 3,
          lane('Thread de travail', node('tx', 'active'), node('send(42)'), node('file', 'active', '42')),
          lane('Thread principal', node('rx', 'borrow', 'récepteur'))),
        step('Recevoir puis attendre la fin', 'recv récupère 42 et attend si le canal est encore vide et connecté. join attend la fin du thread.', channelSource, 5,
          lane('Thread principal', node('recv()', 'active'), node('result = 42'), node('join()', 'active'))),
      ],
      questions: [
        quiz('Quel rôle tx joue-t-il dans le canal ?', ['Il reçoit des valeurs', 'Il envoie des valeurs', 'Il stocke les résultats finaux'], 1,
          'channel crée un émetteur tx et un récepteur rx.'),
        quiz('Que produit ici move sur tx ?', ['Le récepteur est déplacé avec lui', 'Le canal entier est détruit', 'La closure prend possession de tx'], 2,
          'tx est capturé par valeur et transmis à la closure exécutée dans le nouveau thread.'),
        quiz('Que fait recv si le canal est vide et qu’un émetteur existe encore ?', ['Il attend un message ou la fermeture du canal', 'Il lit zéro', 'Il redémarre le thread de travail'], 0,
          'recv est bloquant. Il s’achève à la réception d’un message ou signale que le canal est déconnecté.'),
      ],
    },
    {
      id: 'arc-mutex',
      title: 'Partager un compteur avec Arc et Mutex',
      description: 'Suis la propriété partagée puis l’accès exclusif au compteur.',
      minutes: 5,
      steps: [
        step('Partager la propriété', 'Les deux Arc possèdent la même allocation. Le clonage incrémente le compteur de références fortes.', mutexSource, 3,
          lane('Poignées', node('counter', 'active'), node('other', 'active'), node('Arc', 'neutral', '2 propriétaires')),
          lane('Allocation partagée', node('Mutex'), node('compteur', 'neutral', '0'))),
        step('Verrouiller pour modifier', 'Le thread obtient un garde. Il incrémente le compteur puis le garde temporaire libère le verrou.', mutexSource, 5,
          lane('Accès exclusif', node('lock()', 'borrow'), node('garde', 'active'), node('compteur', 'active', '0 → 1'))),
        step('Lire après la fin du thread', 'Après join, le thread principal acquiert à son tour le verrou et lit 1.', mutexSource, 8,
          lane('Thread principal', node('join terminé'), node('lock()', 'borrow'), node('value = 1', 'active'))),
      ],
      questions: [
        quiz('Quel outil maintient l’allocation en vie tant qu’une poignée la possède ?', ['join', 'Mutex', 'Arc'], 2,
          'Arc partage la propriété et compte ses références fortes de façon atomique.'),
        quiz('Quel outil donne un accès exclusif au compteur le temps d’une écriture ?', ['Mutex et son garde', 'Arc::clone', 'La fermeture move'], 0,
          'lock acquiert le verrou et renvoie un garde qui libère le verrou à sa destruction.'),
        quiz('Pourquoi value vaut-il toujours 1 dans cet exemple réussi ?', ['Les compteurs commencent à 1', 'join garantit que l’incrément est terminé avant la lecture', 'Arc::clone incrémente aussi la valeur du compteur'], 1,
          'Le seul incrément se fait dans le thread de travail. join attend la fin de ce thread avant la lecture.'),
      ],
    },
    {
      id: 'future-poll',
      title: 'Suivre une Future en attente',
      description: 'Observe comment un exécuteur suspend une tâche puis la reprend.',
      minutes: 5,
      steps: [
        step('Créer la Future', 'Appeler load construit une Future. Son corps démarre au premier poll.', futureSource, 6,
          lane('Création', node('load()'), node('Future', 'active', 'créée'), node('corps', 'neutral', 'en attente de poll'))),
        step('Suspendre la tâche', 'Dans un exécuteur Tokio, le minuteur qui attend encore renvoie Pending. L’exécuteur peut avancer une autre tâche.', futureSource, 2,
          lane('Tâche', node('poll', 'active'), node('minuteur', 'borrow', 'en attente'), node('Pending', 'moved')),
          lane('Exécuteur', node('autre tâche', 'active', 'peut avancer'))),
        step('Reprendre au réveil', 'À l’expiration, le Waker signale que la tâche peut être interrogée à nouveau. load termine avec 42.', futureSource, 3,
          lane('Reprise', node('Waker', 'borrow', 'signale la tâche'), node('nouveau poll', 'active'), node('Ready(42)', 'active'))),
      ],
      questions: [
        quiz('Quand le corps de load commence-t-il à s’exécuter ?', ['Au premier poll de la Future', 'Quand son code est compilé', 'Dès l’appel de load()'], 0,
          'Un appel à une fonction async crée une Future. L’exécuteur lui demande d’avancer en appelant poll.'),
        quiz('Que permet Pending ici ?', ['De découvrir la valeur finale', 'De fermer définitivement le minuteur', 'De suspendre la tâche en attendant un réveil'], 2,
          'Pending indique que le résultat doit encore attendre. L’exécuteur peut utiliser ce temps pour une autre tâche prête.'),
        quiz('Quel rôle tient le Waker ?', ['Il exécute la suite de load directement', 'Il signale que la tâche peut être planifiée à nouveau', 'Il calcule la valeur 42'], 1,
          'Le Waker demande à l’exécuteur de réinterroger la tâche. Le résultat arrive lorsque le poll renvoie Ready.'),
      ],
    },
  ],
};

export const CHAPTERS: Chapter[] = [execution, ownership, borrowing, lifetimes, types, concurrency];
