export type ExerciseLocale = 'en' | 'fr' | 'es';

const terms: Record<string, [string, string, string]> = {
  abductors: ['Abductors', 'Abducteurs', 'Abductores'],
  adductors: ['Adductors', 'Adducteurs', 'Aductores'],
  anterior_deltoid: ['Anterior deltoid', 'Deltoïde antérieur', 'Deltoides anterior'],
  biceps_brachii: ['Biceps brachii', 'Biceps brachial', 'Bíceps braquial'],
  brachialis: ['Brachialis', 'Brachial', 'Braquial'],
  brachioradialis: ['Brachioradialis', 'Brachioradial', 'Braquiorradial'],
  erector_spinae: ['Spinal erectors', 'Érecteurs du rachis', 'Erectores espinales'],
  forearm_extensors: ['Forearm extensors', 'Extenseurs de l’avant-bras', 'Extensores del antebrazo'],
  forearm_flexors: ['Forearm flexors', 'Fléchisseurs de l’avant-bras', 'Flexores del antebrazo'],
  forearms: ['Forearms', 'Avant-bras', 'Antebrazos'],
  gastrocnemius: ['Gastrocnemius', 'Gastrocnémien', 'Gastrocnemio'],
  gluteus_maximus: ['Gluteus maximus', 'Grand fessier', 'Glúteo mayor'],
  gluteus_medius: ['Gluteus medius', 'Moyen fessier', 'Glúteo medio'],
  hamstrings: ['Hamstrings', 'Ischio-jambiers', 'Isquiotibiales'],
  hip_flexors: ['Hip flexors', 'Fléchisseurs de la hanche', 'Flexores de cadera'],
  infraspinatus_teres_minor: ['Infraspinatus and teres minor', 'Infra-épineux et petit rond', 'Infraespinoso y redondo menor'],
  lateral_deltoid: ['Lateral deltoid', 'Deltoïde moyen', 'Deltoides lateral'],
  latissimus_dorsi: ['Latissimus dorsi', 'Grand dorsal', 'Dorsal ancho'],
  obliques: ['Obliques', 'Obliques', 'Oblicuos'],
  pectoralis_major: ['Pectoralis major', 'Grand pectoral', 'Pectoral mayor'],
  posterior_deltoid: ['Posterior deltoid', 'Deltoïde postérieur', 'Deltoides posterior'],
  quadratus_lumborum: ['Quadratus lumborum', 'Carré des lombes', 'Cuadrado lumbar'],
  quadriceps: ['Quadriceps', 'Quadriceps', 'Cuádriceps'],
  rectus_abdominis: ['Rectus abdominis', 'Grand droit de l’abdomen', 'Recto abdominal'],
  rhomboids: ['Rhomboids', 'Rhomboïdes', 'Romboides'],
  serratus_anterior: ['Serratus anterior', 'Dentelé antérieur', 'Serrato anterior'],
  soleus: ['Soleus', 'Soléaire', 'Sóleo'],
  supraspinatus: ['Supraspinatus', 'Supra-épineux', 'Supraespinoso'],
  tibialis_anterior: ['Tibialis anterior', 'Tibial antérieur', 'Tibial anterior'],
  transverse_abdominis: ['Transverse abdominis', 'Transverse de l’abdomen', 'Transverso abdominal'],
  trapezius: ['Trapezius', 'Trapèze', 'Trapecio'],
  triceps_brachii: ['Triceps brachii', 'Triceps brachial', 'Tríceps braquial'],
  bodyweight: ['Bodyweight', 'Poids du corps', 'Peso corporal'],
  cardio: ['Cardio', 'Cardio', 'Cardio'],
  olympic: ['Olympic weightlifting', 'Haltérophilie', 'Halterofilia'],
  plyometrics: ['Plyometrics', 'Pliométrie', 'Pliometría'],
  strength: ['Strength training', 'Musculation', 'Entrenamiento de fuerza'],
  stretching: ['Stretching', 'Étirements', 'Estiramiento'],
  beginner: ['Beginner', 'Débutant', 'Principiante'],
  intermediate: ['Intermediate', 'Intermédiaire', 'Intermedio'],
  advanced: ['Advanced', 'Avancé', 'Avanzado'],
  unrated: ['Unrated', 'Niveau à déterminer', 'Nivel sin determinar'],
  abdominals: ['Abdominals', 'Abdominaux', 'Abdominales'],
  ankle_stabilizers: ['Ankle stabilizers', 'Stabilisateurs de la cheville', 'Estabilizadores del tobillo'],
  ankles: ['Ankles', 'Chevilles', 'Tobillos'],
  back: ['Back', 'Dos', 'Espalda'],
  calves: ['Calves', 'Mollets', 'Pantorrillas'],
  chest: ['Chest', 'Pectoraux', 'Pecho'],
  core: ['Core', 'Tronc', 'Zona media'],
  deltoids: ['Deltoids', 'Deltoïdes', 'Deltoides'],
  feet: ['Feet', 'Pieds', 'Pies'],
  glutes: ['Glutes', 'Fessiers', 'Glúteos'],
  grip_muscles: ['Grip muscles', 'Muscles de la préhension', 'Músculos de agarre'],
  groin: ['Groin', 'Aine', 'Ingle'],
  hands: ['Hands', 'Mains', 'Manos'],
  inner_thighs: ['Inner thighs', 'Intérieur des cuisses', 'Cara interna de los muslos'],
  levator_scapulae: ['Levator scapulae', 'Élévateur de la scapula', 'Elevador de la escápula'],
  lower_abs: ['Lower abs', 'Abdominaux inférieurs', 'Abdominales inferiores'],
  rear_deltoids: ['Rear deltoids', 'Deltoïdes postérieurs', 'Deltoides posteriores'],
  rotator_cuff: ['Rotator cuff', 'Coiffe des rotateurs', 'Manguito rotador'],
  shins: ['Shins', 'Tibias', 'Espinillas'],
  sternocleidomastoid: ['Sternocleidomastoid', 'Sterno-cléido-mastoïdien', 'Esternocleidomastoideo'],
  upper_chest: ['Upper chest', 'Haut des pectoraux', 'Pecho superior'],
  wrist_extensors: ['Wrist extensors', 'Extenseurs du poignet', 'Extensores de la muñeca'],
  wrist_flexors: ['Wrist flexors', 'Fléchisseurs du poignet', 'Flexores de la muñeca'],
  wrists: ['Wrists', 'Poignets', 'Muñecas'],
};

const equipment = `assisted|Équipement assisté|Equipo asistido
hammer|Masse|Mazo
leverage_machine|Machine à leviers|Máquina de palancas
roller|Rouleau|Rodillo
rope|Corde|Cuerda
sled_machine|Machine à traîneau|Máquina de trineo
tire|Pneu|Neumático
upper_body_ergometer|Ergomètre à bras|Ergómetro de brazos
weighted|Charge additionnelle|Carga adicional
ab_crunch_machine|Machine à abdominaux|Máquina de abdominales
ab_wheel|Roue abdominale|Rueda abdominal
air_bike|Vélo à résistance à air|Bicicleta de aire
assisted_pullup_machine|Machine à tractions assistées|Máquina de dominadas asistidas
back_extension_machine|Machine d’extension du dos|Máquina de extensión lumbar
barbell|Barre|Barra
battle_rope|Cordes ondulatoires|Cuerdas de batalla
bicep_curl_machine|Machine à biceps|Máquina de curl de bíceps
bicycle|Vélo|Bicicleta
bosu_ball|Demi-ballon BOSU|Media pelota BOSU
cable|Poulie|Polea
chest_fly_machine|Machine à écartés|Máquina de aperturas de pecho
chest_press_machine|Machine à développé pectoral|Máquina de press de pecho
climbing_rope|Corde à grimper|Cuerda para trepar
dip_machine|Machine à dips|Máquina de fondos
dip_station|Barres parallèles|Barras paralelas
donkey_calf_raise_machine|Machine à mollets avec buste penché|Máquina de pantorrillas tipo burro
dumbbell|Haltère|Mancuerna
elliptical|Vélo elliptique|Elíptica
ez_bar|Barre EZ|Barra EZ
flat_bench|Banc plat|Banco plano
adjustable_bench|Banc réglable|Banco ajustable
rack|Cage à squat|Jaula de sentadillas
glute_ham_developer|Banc ischio-fessiers GHD|Banco GHD
hack_squat|Machine à hack squat|Máquina de sentadilla hack
hip_abduction_machine|Machine à abducteurs|Máquina de abducción de cadera
hip_adduction_machine|Machine à adducteurs|Máquina de aducción de cadera
hip_thrust_machine|Machine à poussée de hanches|Máquina de empuje de cadera
jump_rope|Corde à sauter|Cuerda para saltar
kettlebell|Kettlebell|Pesa rusa
lat_pulldown_machine|Machine à tirage vertical|Máquina de jalón al pecho
leg_curl|Machine à flexion des genoux|Máquina de curl femoral
leg_extension|Machine à extension des genoux|Máquina de extensión de piernas
leg_press|Presse à cuisses|Prensa de piernas
loop_band|Élastique en boucle|Banda elástica circular
medicine_ball|Ballon lesté|Balón medicinal
pec_deck|Pec deck|Pec deck
plate_loaded_dip_machine|Machine à dips à disques|Máquina de fondos con discos
plate_loaded_lateral_raise_machine|Machine à élévations latérales à disques|Máquina de elevaciones laterales con discos
plates|Disques|Discos
plyo_box|Caisson pliométrique|Cajón pliométrico
preacher_curl_machine|Machine à curl au pupitre|Máquina de curl predicador
pull_up_bar|Barre de traction|Barra de dominadas
resistance_band|Élastique de résistance|Banda de resistencia
reverse_fly_machine|Machine à écartés inversés|Máquina de aperturas inversas
rings|Anneaux de gymnastique|Anillas de gimnasia
rower|Rameur|Remo ergométrico
sandbag|Sac lesté|Saco de arena
seated_calf_raise_machine|Machine à mollets assis|Máquina de pantorrillas sentado
seated_row_machine|Machine à tirage horizontal assis|Máquina de remo sentado
shoulder_press_machine|Machine à développé épaules|Máquina de press de hombros
shrug_machine|Machine à haussements d’épaules|Máquina de encogimientos
ski_erg|Ergomètre de ski|Ergómetro de esquí
slam_ball|Ballon lesté à lancer au sol|Balón de impacto
sled|Traîneau lesté|Trineo de arrastre
smith_machine|Barre guidée Smith|Máquina Smith
stability_ball|Ballon de stabilité|Pelota de estabilidad
stair_climber|Escalier d’entraînement|Escaladora
standing_calf_raise_machine|Machine à mollets debout|Máquina de pantorrillas de pie
stationary_bike|Vélo stationnaire|Bicicleta estática
suspension_trainer|Sangles de suspension|Correas de suspensión
trap_bar|Barre hexagonale|Barra hexagonal
treadmill|Tapis roulant|Caminadora
tricep_extension_machine|Machine à extension des triceps|Máquina de extensión de tríceps
wall_ball|Ballon lesté à lancer au mur|Balón medicinal para pared
wrist_roller|Rouleau à poignets|Rodillo de muñeca`;

for (const line of equipment.split('\n')) {
  const [id, fr, es] = line.split('|');
  terms[id] = [id.replaceAll('_', ' '), fr, es];
}

export function exerciseTerm(id: string, locale: ExerciseLocale) {
  return terms[id]?.[locale === 'fr' ? 1 : locale === 'es' ? 2 : 0];
}
