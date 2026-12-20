export default {
  language: "Language",
  nav: {
    home: "OBM home",
    menu: "Show menu",
    main: "Main navigation",
    gallery: "Gallery"
  },
  footer: { contact: "Contact" },
  workflow: {
    panel: "Model actions",
    title: "Model generation",
    not_authenticated: "Sign in with GitHub to prepare IDF file generation.",
    authenticated: "Signed in as {login}",
    generate_idf: "Generate IDF file",
    generating:	"Starting generation…",
    success:	"Generation started!",
    error:	"Failed to start workflow",
    view_run:	"View workflow",
    empty_geometry:	"Geometry model is empty."
  },
  feed: {
    load: "load",
    clear: "clear editor",
    typewrite: "typewriting effect"
  },
  artifact: {
    panel: "Generated artifacts",
    model: "Model",
    select: "Select a generated artifact",
    choose: "Choose an artifact…",
    empty: "No locally stored artifacts",
    delete: "Delete",
    unknown_date: "date unknown",
    downloading: "Downloading GitHub artifact…",
    expired: "This GitHub artifact has expired.",
    not_found: "The selected artifact is no longer available locally.",
    deleted: "Artifact deleted from this browser.",
    viewer_missing: "The IDF viewer component is missing."
  },
  error: "error",
  idf_audit: "analysing IDF file…",
  downloading: "downloading",
  no_geometry: "No geometric object (BuildingSurface:Detailed…) found in this file",
  legend: {
    title: "Legend",
    zones: "Zones",
    color_type: "Color: type",
    color_zone: "Color: zone",
    color_boundary: "Color: boundary",
    color_mode: "color mode",
    edges: "edges",
    indoor: "indoor",
    glazings: "glazing",
    reset: "recenter",
    reset_view: "recenter view",
    open_idf: "Open an IDF file…",
    drop_idf: "Drop a .idf file here",
    or_use: "or use",
    construction: "Construction",
    boundary: "boundary",
    support: "support",
    area: "raw area",
    vertices: "vertices",
    boundaries: {
      outdoors: "outdoor",
      ground: "ground",
      surface: "surface / zone",
      adiabatic: "adiabatic",
      zone: "zone",
      other: "other"
    },
    type: "type",
    types: {
      wall: "wall",
      wallInterior: "indoor wall",
      wallGround: "below-grade wall",
      roof: "roof",
      ceiling: "ceiling",
      floor: "floor",
      floorGround: "slab-on-ground",
      window: "window",
      glassdoor: "glazed door",
      door: "door",
      shading: "shading",
      other: "other"
    },
  },
  oauth: {
    title: "OBM — GitHub authentication",
    oauth_request_failed: "OAuth request failed",
    state_verification_failure: "state verification failure",
    github_oauth_failure: "GitHub authorisation failure",
    oauth_code_missing: "Missing OAuth code",
    pkce_datas_missing: "Missing PKCE datas",
    no_session_id: "no session identifier",
    session_verification_failure: "session verification failure",
    unexpected_worker_return: "unexpected worker return",
    test_message: "Test Github OAuth with PKCE through the OBM cloudflare Worker.",
    authorize_with_github: "Authorize through GitHub",
    github_feedback: "Github feedback",
    waiting: "Waiting...",
    ongoing_process: "ongoing process...",
    authenticated: "authentication success !",
    github_account: "Github account",
    identifier: "identifier",
    token_expiry: "access token expiry",
    unknown: "unknown",
    cli_init: "Authentication initialisation",
    cli_pkce: "Generating PKCE parameters",
    cli_prepared: "Preparing OAuth request",
    cli_waiting: "Waiting for GitHub authorization...",
    cli_received: "GitHub authorization received",
    cli_exchange: "Exchanging OAuth code",
    cli_session: "Creating session",
    cli_verify: "Verifying identity",
    cli_success: "Authentication successful.",
    cli_welcome: "Welcome,",
    cli_close_manually: "An error occurred. You can close this window.",
    cli_closing: "Authentication complete. Closing window...",
    cli_returning: "Authentication complete. Returning to OBM...",
    cli_return_to_obm: "Return to OBM"
  },
  collada: {
    surprise: "Very often, it is only when you are on the field " +
      "and ready to install an equipment that you realize it cannot be positioned as planned.",
    scene_declaration: "To avoid surprises, " +
      "switch to 3D before going on-site : " +
      "sketch your scene using tags like <code>pipe</code> or <code>wall</code>, and " +
      "use <code>collada-object</code> to render the equipments. " +
      "To create a pipe, declare a sequence of points, " +
      "specify a radius, and the pipe will be rendered along the curve."
  },
  gallery: {
    build: "A 3D view for your HVAC system"
  },
  home: {
    master: "Understand and control your building's operations through a digital twin",
    try: "Try to build",
    title: "Take control of your energy consumption",
    intro: "At OBM, we take care of your energy systems, including boilers and air handling units.",
    supervision: "We monitor how they operate and work with your facilities operator on preventive maintenance.",
    algorithms: "Our artificial intelligence algorithms optimise distribution throughout your buildings, helping you save energy without compromising comfort.",
    discover: "Discover BIOS", buildingAlt: "Building"
  },
  philosophy: {
    title: "Towards the energy internet",
    paragraph1: "In the digital world, few startups focus on the day-to-day experience of field technicians, who spend their days carrying out hands-on work in plant rooms and boiler rooms.",
    paragraph2: "Yet field technicians are among the people who can benefit most from making data useful and accessible.",
    paragraph3: "OBM wants to build a technology platform that improves field technicians' daily work, replacing the old productivity-driven model with one centred on the customer.",
    paragraph4: "That is why we focus on hardware and actuators. Rather than adding another product on top of existing software, we want to change the paradigm and transform maintenance work.",
    view3d: "Switch to the 3D version", actuatorExamples: "Actuator examples",
    servo: "Servo motor", pump: "Circulator / pump", valve: "Three-way valve", burner: "Gas burner",
    chooseImage: "Choose an image", previousImage: "Previous image", nextImage: "Next image", showImage: "Show image"
  },
  philosophy3d: { valve: "Valve", pump: "Pump", servo: "Servo motor", burner: "Burner" }
};