export default {
  language: "Langue",
  nav: {
    home: "Accueil OBM",
    menu: "Afficher le menu",
    main: "Navigation principale",
    gallery: "Gallerie"
  },
  footer: { contact: "Contact" },
  workflow: {
    panel: "Actions du modèle",
    title: "Génération du modèle",
    not_authenticated: "Connectez-vous avec GitHub pour préparer la génération du fichier IDF.",
    authenticated: "Connecté en tant que {login}.",
    generate_idf: "Générer le fichier IDF",
    generating:	"Lancement de la génération…",
    success:	"Génération lancée !",
    error:	"Échec du lancement du workflow",
    view_run:	"Voir le workflow",
    empty_geometry:	"Le modèle géométrique est vide.",
    following: "Suivi du workflow…",
    run_id_missing: "Le workflow a été lancé, mais GitHub n’a pas retourné son identifiant. Le suivi ne peut pas être engagé de façon fiable.",
    polling: "Génération en cours…",
    completed: "Génération terminée. Le modèle IDF a été chargé.",
    failed: "Échec du workflow",
    tracking_error: "Impossible de suivre le workflow",
    invalid_status: "Réponse inattendue du statut du workflow.",
    session_required: "Reconnectez-vous pour reprendre le suivi du workflow.",
    artifact_loading: "Chargement de l’artefact IDF généré…",
    artifact_not_found: "L’artefact IDF généré est introuvable pour cette exécution.",
    viewer_missing: "Le visualiseur d’artefacts n’est pas disponible sur cette page."
  },
  feed: {
    load: "charger",
    clear: "effacer l'éditeur",
    typewrite: "effet machine à écrire"
  },
  artifact: {
    panel: "Modèles générés",
    model: "Modèle",
    select: "Sélectionner un artefact généré",
    choose: "Choisir un artefact…",
    empty: "Aucun artefact enregistré localement",
    delete: "Supprimer",
    unknown_date: "date inconnue",
    downloading: "Téléchargement de l’artefact GitHub…",
    expired: "Cet artefact GitHub a expiré.",
    not_found: "L’artefact sélectionné n’existe plus localement.",
    deleted: "Artefact supprimé de ce navigateur.",
    viewer_missing: "Le composant idf-viewer est absent."
  },
  error: "erreur",
  idf_audit: "Analyse du fichier IDF…",
  downloading: "Téléchargement de",
  no_geometry: "Aucune surface géométrique (BuildingSurface:Detailed…) trouvée dans ce fichier",
  legend: {
    title: "Légende",
    zones: "Zones",
    color_type: "Couleur : type",
    color_zone: "Couleur : zone",
    color_boundary: "Couleur : condition limite",
    color_mode: "Mode de coloration",
    edges: "Arêtes",
    indoor: "Intérieur",
    glazings: "Vitrages",
    reset: "Recentrer",
    reset_view: "Recentrer la vue",
    open_idf: "Ouvrir un IDF…",
    drop_idf: "Déposez un fichier .idf ici",
    or_use: "ou utilisez",
    construction: "Construction",
    boundary: "Condition limite",
    support: "Support",
    area: "Aire brute",
    vertices: "Sommets",
    boundaries: {
      outdoors: "Extérieur",
      ground: "Sol",
      surface: "Surface / zone",
      adiabatic: "Adiabatique",
      zone: "Zone",
      other: "Autre"
    },
    type: "Type",
    types: {
      wall: "Mur extérieur",
      wallInterior: "Mur intérieur",
      wallGround: "Mur enterré",
      roof: "Toiture",
      ceiling: "Plafond",
      floor: "Plancher",
      floorGround: "Plancher sur sol",
      window: "Fenêtre",
      glassdoor: "Porte vitrée",
      door: "Porte",
      shading: "Masque",
      other: "Autre"
    },
  },
  oauth: {
    title: "OBM — Authentification via GitHub",
    oauth_request_failed: "échec de l'authentification OAuth",
    state_verification_failure: "Impossible de vérifier l'état.",
    github_oauth_failure: "Echec de l'autorisation GitHub.",
    oauth_code_missing: "Code OAuth absent.",
    pkce_datas_missing: "Données PKCE absentes.",
    no_session_id: "Identifiant de session absent.",
    session_verification_failure: "Echec de vérification de la session.",
    unexpected_worker_return: "Réponse inattendue du worker.",
    test_message: "Tester l'autorisation GitHub avec PKCE et le Worker Cloudflare d'OBM.",
    authorize_with_github: "Autoriser avec GitHub",
    github_feedback: "Retour Github",
    waiting: "En attente...",
    ongoing_process: "Traitement en cours...",
    authenticated: "Authentification réussie !",
    github_account: "Compte Github",
    identifier: "Identifiant",
    token_expiry: "Expiration de jeton d'accès",
    unknown: "inconnue",
    cli_init: "Initialisation de l’authentification",
    cli_pkce: "Génération des paramètres PKCE",
    cli_prepared: "Préparation de la requête OAuth",
    cli_waiting: "En attente de l’autorisation GitHub...",
    cli_received: "Autorisation GitHub reçue",
    cli_exchange: "Échange du code OAuth",
    cli_session: "Création de la session",
    cli_verify: "Vérification de l’identité",
    cli_success: "Authentification réussie.",
    cli_welcome: "Bienvenue,",
    cli_close_manually: "Une erreur est survenue. Vous pouvez fermer cette fenêtre.",
    cli_closing: "Authentification terminée. Fermeture de la fenêtre...",
    cli_returning: "Authentification terminée. Retour vers OBM...",
    cli_return_to_obm: "Retourner sur OBM"
  },
  collada: {
    surprise: "Bien souvent, c'est seulement lorsqu'on est sur le terrain " +
      "prêt à installer un équipement, " +
      "qu'on se rend compte qu'il ne peut être positionné comme prévu.",
    scene_declaration: "Pour éviter les surprises, " +
      "passez en réalité virtuelle avant de vous rendre sur site : " +
      "schematisez votre scene avec les balises <code>pipe</code> et <code>wall</code> et " +
      "utilisez <code>collada-object</code> pour le rendu des équipements. " +
      "Pour dessiner une tuyauterie, déclarez une succession de points, " +
      "spécifiez un rayon et le tube se matérialisera autour de la courbe."
  },
  gallery: {
    build: "Organisez votre système énergétique"
  },
  home: {
    master: "Maitrisez le fonctionnement de votre bâtiment à travers un jumeau numérique",
    try: "Passer à la construction",
    title: "Pilotez vos consommations énergétiques",
    intro: "Chez OBM, nous prenons soin de vos systèmes énergétiques, chaudières, centrales de traitement d'air.",
    supervision: "Nous en supervisons le fonctionnement et faisons le lien avec votre exploitant pour la maintenance préventive.",
    algorithms: "Nos algorithmes d'intelligence artificielle optimisent la distribution dans vos bâtiments, pour vous permettre d'économiser de l'énergie sans aucune dégradation du confort.",
    discover: "Découvrez BIOS", buildingAlt: "Immeuble"
  },
  philosophy: {
    title: "En route vers l'internet de l'énergie",
    paragraph1: "Dans le monde du numérique, peu de startups se penchent sur l’expérience ressentie par les agents de terrain, qui font des actions mécaniques, dans le cambouis toute la journée, au fond des salles des machines et des chaufferies.",
    paragraph2: "Pourtant, s'il y a bien une population pour qui l'exploitation de la donnée peut s'avérer fondamentale, c'est bien celle-là.",
    paragraph3: "OBM veut créer une plateforme tech qui changerait le quotidien des agents de terrain, en remplaçant intégralement le modèle productiviste du passé par un modèle centré client.",
    paragraph4: "C'est pourquoi nous faisons le choix de nous intéresser de près au hardware et aux actionneurs. Nous ne voulons pas d'un nouveau produit se rajoutant verticalement aux logiciels existants, mais changer de paradigme pour révolutionner les métiers de la maintenance.",
    view3d: "Passer à la version 3D", actuatorExamples: "Exemples d'actionneurs",
    servo: "Servomoteur", pump: "Circulateur / pompe", valve: "Vanne 3 voies", burner: "Brûleur gaz",
    chooseImage: "Choisir une image", previousImage: "Image précédente", nextImage: "Image suivante", showImage: "Afficher l’image"
  },
  philosophy3d: { valve: "Vanne", pump: "Pompe", servo: "Servomoteur", burner: "Brûleur" }
};