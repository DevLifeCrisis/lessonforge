-- Migration: Create lesson_templates table for template library
-- Date: 2026-04-12

CREATE TABLE public.lesson_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  grade TEXT NOT NULL,
  subject TEXT NOT NULL,
  objectives TEXT,
  materials TEXT,
  activities TEXT,
  assessment TEXT,
  differentiation TEXT,
  duration TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  is_premium BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_templates_subject ON public.lesson_templates(subject);
CREATE INDEX idx_templates_grade ON public.lesson_templates(grade);
CREATE INDEX idx_templates_category ON public.lesson_templates(category);
CREATE INDEX idx_templates_premium ON public.lesson_templates(is_premium);

-- RLS
ALTER TABLE public.lesson_templates ENABLE ROW LEVEL SECURITY;

-- Everyone can read templates (public library)
CREATE POLICY "Anyone can read templates" ON public.lesson_templates
  FOR SELECT USING (true);

-- Only admins can insert/update/delete (enforced at API level with service role)
CREATE POLICY "Service role manages templates" ON public.lesson_templates
  FOR ALL USING (true);

-- Seed 12 starter templates across subjects and grades
INSERT INTO public.lesson_templates (title, description, grade, subject, objectives, materials, activities, assessment, differentiation, duration, category, is_premium) VALUES
(
  'Introduction to Fractions',
  'Students explore the concept of fractions using visual models and real-world examples. Great for building foundational understanding.',
  'Grade 3',
  'Mathematics',
  'Students will identify fractions as parts of a whole. Students will represent fractions using visual models. Students will compare simple fractions with like denominators.',
  'Fraction circle manipulatives, whiteboard and markers, fraction worksheet, colored paper for folding activities',
  'Warm-up: Pizza sharing scenario (10 min). Direct instruction: Parts of a whole with fraction circles (15 min). Guided practice: Folding paper into equal parts (10 min). Independent practice: Fraction worksheet (10 min). Wrap-up: Exit ticket (5 min).',
  'Exit ticket: Identify and draw 3 fractions. Worksheet completion with 80% accuracy. Observation during manipulative work.',
  'ELL: Visual vocabulary cards for fraction terms. IEP/504: Pre-cut fraction pieces, extended time. Gifted: Challenge problems comparing unlike denominators.',
  '50 minutes',
  'foundational',
  false
),
(
  'Causes of the American Civil War',
  'An analytical lesson exploring the economic, social, and political factors that led to the Civil War through primary source analysis.',
  'Grade 8',
  'History',
  'Students will identify at least three major causes of the Civil War. Students will analyze primary sources for perspective and bias. Students will construct an argument about the most significant cause.',
  'Primary source packets (excerpts from Lincoln-Douglas debates, slave narratives, economic data), graphic organizer, chromebooks for research',
  'Do-Now: KWL chart on Civil War causes (5 min). Mini-lecture: Overview of tensions 1820-1860 (15 min). Group activity: Primary source stations (20 min). Class discussion: Ranking causes by significance (10 min). Exit ticket (5 min).',
  'Completed graphic organizer. Exit ticket: Written paragraph arguing most significant cause with evidence. Participation in group discussion.',
  'ELL: Simplified primary source excerpts with vocabulary support. IEP/504: Graphic organizer with sentence starters. Gifted: Additional primary sources for deeper analysis.',
  '50 minutes',
  'analysis',
  false
),
(
  'Photosynthesis Lab Investigation',
  'Hands-on lab where students investigate how light affects the rate of photosynthesis using aquatic plants.',
  'Grade 7',
  'Science',
  'Students will explain the process of photosynthesis. Students will design a controlled experiment. Students will collect and analyze data on oxygen production.',
  'Elodea plants, beakers, baking soda solution, light sources (desk lamps), rulers, timers, lab notebooks, safety goggles',
  'Pre-lab discussion and safety review (10 min). Lab procedure demonstration (5 min). Student lab work in pairs (25 min). Data sharing and class discussion (10 min). Lab notebook completion (10 min).',
  'Lab report with data table and analysis questions. Pre/post quiz on photosynthesis equation. Lab safety compliance observation.',
  'ELL: Bilingual lab procedure cards. IEP/504: Pre-filled data table template, partnered with peer mentor. Gifted: Design extension experiment testing additional variables.',
  '60 minutes',
  'lab',
  false
),
(
  'Persuasive Essay Writing Workshop',
  'Students learn the structure of persuasive writing and draft their own persuasive essays on a topic of their choice.',
  'Grade 5',
  'English Language Arts',
  'Students will identify the components of a persuasive essay. Students will develop a thesis statement with supporting reasons. Students will use transition words to connect ideas.',
  'Mentor text examples, persuasive essay graphic organizer, transition word reference sheet, writing journals, anchor chart paper',
  'Read-aloud of mentor persuasive text (10 min). Mini-lesson: Anatomy of a persuasive essay (10 min). Brainstorm topics and choose one (5 min). Graphic organizer completion (15 min). Begin drafting (10 min).',
  'Completed graphic organizer with thesis and 3 supporting reasons. Draft paragraph using at least 2 transition words. Peer review checklist.',
  'ELL: Word bank with persuasive vocabulary and sentence frames. IEP/504: Modified organizer with fewer required reasons, speech-to-text option. Gifted: Include counterargument paragraph.',
  '50 minutes',
  'writing',
  false
),
(
  'Introduction to Coding with Scratch',
  'Students learn basic programming concepts by creating an interactive story in Scratch.',
  'Grade 4',
  'Computer Science',
  'Students will understand sequence and loops in programming. Students will create a simple Scratch project with at least two sprites. Students will debug a program when it does not work as expected.',
  'Chromebooks/computers with Scratch access, projector, printed Scratch block reference cards, planning worksheet',
  'Demo: What is coding? Interactive discussion (8 min). Guided tutorial: Moving a sprite (12 min). Pair programming: Add a second sprite and dialogue (15 min). Share and present projects (10 min). Reflection journal entry (5 min).',
  'Completed Scratch project with 2+ sprites and sequential actions. Planning worksheet. Reflection journal response about what they learned.',
  'ELL: Visual block reference cards in home language. IEP/504: Pre-built starter project to modify. Gifted: Add conditional logic (if/then blocks) to project.',
  '50 minutes',
  'technology',
  false
),
(
  'World Map Skills and Continents',
  'Students develop map reading skills by identifying continents, oceans, and using cardinal directions.',
  'Grade 2',
  'Geography',
  'Students will identify all seven continents and five oceans. Students will use cardinal directions (N, S, E, W). Students will locate features on a world map.',
  'Large wall map, individual student maps, colored pencils, compass rose handout, continent flashcards, globe',
  'Song: Continent song with movement (5 min). Direct instruction: Compass rose and cardinal directions (10 min). Guided practice: Labeling map together (10 min). Partner activity: Continent scavenger hunt (15 min). Map coloring activity (10 min).',
  'Completed labeled map with all continents and oceans. Verbal quiz: Point to named continent/ocean. Scavenger hunt answer sheet.',
  'ELL: Continent names in home language alongside English. IEP/504: Pre-labeled map for tracing, larger print materials. Gifted: Add major countries to each continent.',
  '50 minutes',
  'foundational',
  false
),
(
  'Elements of Art: Color Theory',
  'Students explore primary, secondary, and tertiary colors through hands-on color mixing experiments.',
  'Grade 6',
  'Art',
  'Students will identify primary, secondary, and tertiary colors. Students will mix paints to create a complete color wheel. Students will explain warm and cool color families.',
  'Tempera paint (red, yellow, blue, white, black), palettes, brushes, water cups, paper towels, color wheel template, smocks',
  'Visual warm-up: Color in nature slideshow (5 min). Direct instruction: Color theory basics with demo (10 min). Guided mixing: Create secondary colors (10 min). Independent work: Complete color wheel (15 min). Gallery walk and discussion (10 min).',
  'Completed color wheel with accurate mixing. Written reflection on warm vs cool colors. Clean-up and material care.',
  'ELL: Visual color vocabulary cards. IEP/504: Pre-mixed secondary colors available as reference, larger template. Gifted: Create a monochromatic value scale.',
  '50 minutes',
  'creative',
  false
),
(
  'Rhythm and Beat Patterns',
  'Students learn to read basic rhythm notation and create their own rhythm patterns using body percussion.',
  'Grade 1',
  'Music',
  'Students will clap and identify quarter notes and eighth notes. Students will maintain a steady beat. Students will compose a 4-beat rhythm pattern.',
  'Rhythm flashcards, rhythm sticks or hand drums, whiteboard, rhythm composition strips, recorded music samples',
  'Warm-up: Echo clapping game (5 min). Introduce quarter and eighth notes with visuals (10 min). Group practice: Read and clap rhythm cards (10 min). Composition: Create own 4-beat pattern (10 min). Performance: Share patterns with class (10 min).',
  'Performance of composed rhythm. Correct identification of note values. Active participation in echo clapping.',
  'ELL: Visual-only notation without text labels initially. IEP/504: Simplified 2-beat patterns, use of instruments instead of clapping. Gifted: Add rest symbols to compositions.',
  '45 minutes',
  'creative',
  false
),
(
  'Nutrition and Healthy Eating Choices',
  'Students learn about food groups, balanced meals, and how to make healthy eating decisions.',
  'Grade 3',
  'Health',
  'Students will identify the five food groups. Students will explain why balanced meals are important. Students will plan a healthy meal using all food groups.',
  'MyPlate poster, food group sorting cards, paper plates, magazines for cutting, glue sticks, healthy meal planning worksheet',
  'Warm-up: What did you eat yesterday? (5 min). Introduction to MyPlate and food groups (10 min). Sorting activity: Categorize food cards by group (10 min). Create-a-plate: Design a balanced meal collage (15 min). Share and discuss meals (10 min).',
  'Completed food group sort with 90% accuracy. Balanced meal plate with all 5 food groups represented. Written explanation of one healthy choice.',
  'ELL: Food cards with images and bilingual labels. IEP/504: Pre-sorted example plate for reference. Gifted: Research and present on a specific nutrient.',
  '50 minutes',
  'health',
  false
),
(
  'Advanced Poetry Analysis: Metaphor and Symbolism',
  'Students analyze published poems for figurative language, focusing on how metaphor and symbolism create deeper meaning.',
  'Grade 10',
  'English Language Arts',
  'Students will identify metaphors and symbols in published poetry. Students will explain how figurative language contributes to theme. Students will write an analytical paragraph with textual evidence.',
  'Poetry anthology (selected poems by Dickinson, Hughes, Frost), annotation guide, analytical paragraph template, highlighters',
  'Warm-up: Quick-write on a personal symbol (5 min). Mini-lesson: Metaphor vs simile vs symbol review (10 min). Guided annotation of model poem (10 min). Small group: Analyze assigned poem for figurative language (15 min). Independent: Write analytical paragraph (10 min).',
  'Annotated poem with identified metaphors and symbols. Analytical paragraph with thesis, evidence, and explanation. Group presentation of findings.',
  'ELL: Glossary of literary terms with examples. IEP/504: Shortened poem selection, paragraph frame. Gifted: Compare use of symbolism across two poems.',
  '50 minutes',
  'analysis',
  true
),
(
  'Data Analysis with Graphs and Charts',
  'Students collect, organize, and represent data using bar graphs, line graphs, and pie charts, then draw conclusions.',
  'Grade 5',
  'Mathematics',
  'Students will organize data into tables. Students will create appropriate graphs for different data types. Students will interpret graphs to draw conclusions and make predictions.',
  'Graph paper, rulers, colored pencils, data collection survey sheets, sample datasets, chromebooks for digital graphing (optional)',
  'Warm-up: Read and interpret a mystery graph (5 min). Mini-lesson: When to use bar vs line vs pie charts (10 min). Collect class survey data (5 min). Create graphs from collected data (20 min). Gallery walk and analysis questions (10 min).',
  'Correctly constructed graph with title, labels, and scale. Written analysis answering 3 interpretation questions. Peer feedback during gallery walk.',
  'ELL: Graph vocabulary word wall with visual examples. IEP/504: Pre-drawn axes with labeled intervals. Gifted: Create a misleading graph and explain how it distorts data.',
  '50 minutes',
  'data',
  true
),
(
  'Spanish Greetings and Introductions',
  'Students learn basic Spanish greetings, introductions, and polite expressions through interactive dialogue practice.',
  'Grade 6',
  'Foreign Language',
  'Students will greet others in Spanish using formal and informal registers. Students will introduce themselves with name, age, and origin. Students will use polite expressions (por favor, gracias, de nada).',
  'Vocabulary flashcards, dialogue scripts, audio recordings of native speakers, role-play prompt cards, mini whiteboards',
  'Warm-up: Listen to greeting audio clips (5 min). Vocabulary introduction with flashcards and repetition (10 min). Model dialogue demonstration (5 min). Pair practice: Scripted dialogues (10 min). Free practice: Unscripted introductions (10 min). Cool-down: Write a short self-introduction (10 min).',
  'Written self-introduction paragraph in Spanish. Oral performance of greeting dialogue with partner. Vocabulary quiz matching greetings to meanings.',
  'ELL: Cognate highlighting for English/Spanish similarities. IEP/504: Sentence frames for dialogue, audio support. Gifted: Add follow-up questions to dialogue (How are you? Where are you from?).',
  '50 minutes',
  'language',
  false
);
