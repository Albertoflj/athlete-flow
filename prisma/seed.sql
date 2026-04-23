--
-- PostgreSQL database dump
--

\restrict Ui74QSTCu0TATNeZh4exrKRYwX4bg9ob2gKyRNPAxMlcZ7VLLgUUfclMitOsbHh

-- Dumped from database version 16.12
-- Dumped by pg_dump version 16.12

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.session DROP CONSTRAINT IF EXISTS "session_userId_fkey";
ALTER TABLE IF EXISTS ONLY public.nutrition_recommendations DROP CONSTRAINT IF EXISTS "nutrition_recommendations_athleteId_fkey";
ALTER TABLE IF EXISTS ONLY public.notifications DROP CONSTRAINT IF EXISTS "notifications_userId_fkey";
ALTER TABLE IF EXISTS ONLY public.athlete_conditions DROP CONSTRAINT IF EXISTS "athlete_conditions_athleteId_fkey";
ALTER TABLE IF EXISTS ONLY public.account DROP CONSTRAINT IF EXISTS "account_userId_fkey";
ALTER TABLE IF EXISTS ONLY public."TrainingSession" DROP CONSTRAINT IF EXISTS "TrainingSession_groupId_fkey";
ALTER TABLE IF EXISTS ONLY public."TrainingSession" DROP CONSTRAINT IF EXISTS "TrainingSession_createdById_fkey";
ALTER TABLE IF EXISTS ONLY public."Group" DROP CONSTRAINT IF EXISTS "Group_coachId_fkey";
ALTER TABLE IF EXISTS ONLY public."Coach" DROP CONSTRAINT IF EXISTS "Coach_userId_fkey";
ALTER TABLE IF EXISTS ONLY public."Athlete" DROP CONSTRAINT IF EXISTS "Athlete_userId_fkey";
ALTER TABLE IF EXISTS ONLY public."Athlete" DROP CONSTRAINT IF EXISTS "Athlete_groupId_fkey";
ALTER TABLE IF EXISTS ONLY public."Athlete" DROP CONSTRAINT IF EXISTS "Athlete_coachId_fkey";
ALTER TABLE IF EXISTS ONLY public."AthleteSessionData" DROP CONSTRAINT IF EXISTS "AthleteSessionData_sessionId_fkey";
ALTER TABLE IF EXISTS ONLY public."AthleteSessionData" DROP CONSTRAINT IF EXISTS "AthleteSessionData_athleteId_fkey";
ALTER TABLE IF EXISTS ONLY public."AthleteMeasurement" DROP CONSTRAINT IF EXISTS "AthleteMeasurement_athleteId_fkey";
ALTER TABLE IF EXISTS ONLY public."Admin" DROP CONSTRAINT IF EXISTS "Admin_userId_fkey";
DROP INDEX IF EXISTS public.session_token_key;
DROP INDEX IF EXISTS public."User_email_key";
DROP INDEX IF EXISTS public."Coach_userId_key";
DROP INDEX IF EXISTS public."Athlete_userId_key";
DROP INDEX IF EXISTS public."AthleteSessionData_sessionId_athleteId_key";
DROP INDEX IF EXISTS public."Admin_userId_key";
ALTER TABLE IF EXISTS ONLY public.verification DROP CONSTRAINT IF EXISTS verification_pkey;
ALTER TABLE IF EXISTS ONLY public.session DROP CONSTRAINT IF EXISTS session_pkey;
ALTER TABLE IF EXISTS ONLY public.nutrition_recommendations DROP CONSTRAINT IF EXISTS nutrition_recommendations_pkey;
ALTER TABLE IF EXISTS ONLY public.notifications DROP CONSTRAINT IF EXISTS notifications_pkey;
ALTER TABLE IF EXISTS ONLY public.athlete_conditions DROP CONSTRAINT IF EXISTS athlete_conditions_pkey;
ALTER TABLE IF EXISTS ONLY public.account DROP CONSTRAINT IF EXISTS account_pkey;
ALTER TABLE IF EXISTS ONLY public."User" DROP CONSTRAINT IF EXISTS "User_pkey";
ALTER TABLE IF EXISTS ONLY public."TrainingSession" DROP CONSTRAINT IF EXISTS "TrainingSession_pkey";
ALTER TABLE IF EXISTS ONLY public."Group" DROP CONSTRAINT IF EXISTS "Group_pkey";
ALTER TABLE IF EXISTS ONLY public."Coach" DROP CONSTRAINT IF EXISTS "Coach_pkey";
ALTER TABLE IF EXISTS ONLY public."Athlete" DROP CONSTRAINT IF EXISTS "Athlete_pkey";
ALTER TABLE IF EXISTS ONLY public."AthleteSessionData" DROP CONSTRAINT IF EXISTS "AthleteSessionData_pkey";
ALTER TABLE IF EXISTS ONLY public."AthleteMeasurement" DROP CONSTRAINT IF EXISTS "AthleteMeasurement_pkey";
ALTER TABLE IF EXISTS ONLY public."Admin" DROP CONSTRAINT IF EXISTS "Admin_pkey";
ALTER TABLE IF EXISTS public.nutrition_recommendations ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.notifications ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.athlete_conditions ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public."TrainingSession" ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public."Group" ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public."Coach" ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public."AthleteSessionData" ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public."AthleteMeasurement" ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public."Athlete" ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public."Admin" ALTER COLUMN id DROP DEFAULT;
DROP TABLE IF EXISTS public.verification;
DROP TABLE IF EXISTS public.session;
DROP SEQUENCE IF EXISTS public.nutrition_recommendations_id_seq;
DROP TABLE IF EXISTS public.nutrition_recommendations;
DROP SEQUENCE IF EXISTS public.notifications_id_seq;
DROP TABLE IF EXISTS public.notifications;
DROP SEQUENCE IF EXISTS public.athlete_conditions_id_seq;
DROP TABLE IF EXISTS public.athlete_conditions;
DROP TABLE IF EXISTS public.account;
DROP TABLE IF EXISTS public."User";
DROP SEQUENCE IF EXISTS public."TrainingSession_id_seq";
DROP TABLE IF EXISTS public."TrainingSession";
DROP SEQUENCE IF EXISTS public."Group_id_seq";
DROP TABLE IF EXISTS public."Group";
DROP SEQUENCE IF EXISTS public."Coach_id_seq";
DROP TABLE IF EXISTS public."Coach";
DROP SEQUENCE IF EXISTS public."Athlete_id_seq";
DROP SEQUENCE IF EXISTS public."AthleteSessionData_id_seq";
DROP TABLE IF EXISTS public."AthleteSessionData";
DROP SEQUENCE IF EXISTS public."AthleteMeasurement_id_seq";
DROP TABLE IF EXISTS public."AthleteMeasurement";
DROP TABLE IF EXISTS public."Athlete";
DROP SEQUENCE IF EXISTS public."Admin_id_seq";
DROP TABLE IF EXISTS public."Admin";
DROP TYPE IF EXISTS public."WeatherCondition";
DROP TYPE IF EXISTS public."SessionType";
DROP TYPE IF EXISTS public."Role";
DROP TYPE IF EXISTS public."Gender";
DROP TYPE IF EXISTS public."AlertLevel";
DROP TYPE IF EXISTS public."AgeCategory";
--
-- Name: AgeCategory; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AgeCategory" AS ENUM (
    'U15',
    'U17',
    'U19',
    'SENIOR'
);


--
-- Name: AlertLevel; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."AlertLevel" AS ENUM (
    'NORMAL',
    'ACCUMULATION',
    'SYSTEMIC_ALERT',
    'CRITICAL'
);


--
-- Name: Gender; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."Gender" AS ENUM (
    'MALE',
    'FEMALE'
);


--
-- Name: Role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."Role" AS ENUM (
    'ADMIN',
    'COACH',
    'ATHLETE',
    'UNDETERMINED'
);


--
-- Name: SessionType; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."SessionType" AS ENUM (
    'TRAINING',
    'MATCH',
    'TEST'
);


--
-- Name: WeatherCondition; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public."WeatherCondition" AS ENUM (
    'CLEAR',
    'CLOUDY',
    'RAIN',
    'SNOW',
    'WIND',
    'EXTREME_HEAT',
    'EXTREME_COLD'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: Admin; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Admin" (
    id integer NOT NULL,
    "userId" text NOT NULL,
    "superAdmin" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Admin_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Admin_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Admin_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Admin_id_seq" OWNED BY public."Admin".id;


--
-- Name: Athlete; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Athlete" (
    id integer NOT NULL,
    "userId" text NOT NULL,
    "coachId" integer,
    "groupId" integer,
    "ageCategory" public."AgeCategory",
    age integer,
    "esp32Port" text,
    "polarDeviceId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AthleteMeasurement; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AthleteMeasurement" (
    id integer NOT NULL,
    "athleteId" integer NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    height double precision,
    weight double precision,
    "fatPercent" double precision,
    "fatMass" double precision,
    "fatFreeMass" double precision,
    "muscleMass" double precision,
    bmi double precision,
    "metabolicAge" integer,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AthleteMeasurement_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."AthleteMeasurement_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: AthleteMeasurement_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."AthleteMeasurement_id_seq" OWNED BY public."AthleteMeasurement".id;


--
-- Name: AthleteSessionData; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."AthleteSessionData" (
    id integer NOT NULL,
    "sessionId" integer NOT NULL,
    "athleteId" integer NOT NULL,
    "cardioLoad" double precision,
    "muscleLoad" double precision,
    "tlScore" double precision,
    distance double precision,
    "maxSpeed" double precision,
    "sprintCount" integer,
    "hrAvg" double precision,
    "hrMax" double precision,
    hrv double precision,
    vo2max double precision,
    "vo2maxLevel" double precision,
    "alertLevel" public."AlertLevel",
    conclusion text,
    "avgBodyTemp" double precision,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: AthleteSessionData_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."AthleteSessionData_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: AthleteSessionData_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."AthleteSessionData_id_seq" OWNED BY public."AthleteSessionData".id;


--
-- Name: Athlete_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Athlete_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Athlete_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Athlete_id_seq" OWNED BY public."Athlete".id;


--
-- Name: Coach; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Coach" (
    id integer NOT NULL,
    "userId" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Coach_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Coach_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Coach_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Coach_id_seq" OWNED BY public."Coach".id;


--
-- Name: Group; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."Group" (
    id integer NOT NULL,
    name text NOT NULL,
    "ageCategory" public."AgeCategory" NOT NULL,
    sport text DEFAULT 'Football'::text NOT NULL,
    description text,
    "coachId" integer NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: Group_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."Group_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: Group_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."Group_id_seq" OWNED BY public."Group".id;


--
-- Name: TrainingSession; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."TrainingSession" (
    id integer NOT NULL,
    "groupId" integer NOT NULL,
    type public."SessionType" NOT NULL,
    date timestamp(3) without time zone NOT NULL,
    duration integer NOT NULL,
    context text,
    temperature double precision,
    "weatherCondition" public."WeatherCondition",
    notes text,
    "avgCardioLoad" double precision,
    "avgMuscleLoad" double precision,
    "avgHrPercent" double precision,
    "avgDistance" double precision,
    "avgHrv" double precision,
    "staffConclusions" text,
    "createdById" text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: TrainingSession_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public."TrainingSession_id_seq"
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: TrainingSession_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public."TrainingSession_id_seq" OWNED BY public."TrainingSession".id;


--
-- Name: User; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public."User" (
    id text NOT NULL,
    role public."Role" DEFAULT 'UNDETERMINED'::public."Role" NOT NULL,
    email text NOT NULL,
    "emailVerified" boolean DEFAULT false NOT NULL,
    phone text,
    name text,
    "firstName" text,
    "lastName" text,
    "dateOfBirth" timestamp(3) without time zone,
    gender public."Gender",
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: account; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account (
    id text NOT NULL,
    "accountId" text NOT NULL,
    "providerId" text NOT NULL,
    "userId" text NOT NULL,
    "accessToken" text,
    "refreshToken" text,
    "idToken" text,
    "accessTokenExpiresAt" timestamp(3) without time zone,
    "refreshTokenExpiresAt" timestamp(3) without time zone,
    scope text,
    password text,
    "createdAt" timestamp(3) without time zone NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


--
-- Name: athlete_conditions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.athlete_conditions (
    id integer NOT NULL,
    "athleteId" integer NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "muscleData" jsonb NOT NULL,
    "fatigueLevel" integer,
    notes text,
    "seenByCoach" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: athlete_conditions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.athlete_conditions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: athlete_conditions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.athlete_conditions_id_seq OWNED BY public.athlete_conditions.id;


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id integer NOT NULL,
    "userId" text NOT NULL,
    type text NOT NULL,
    message text NOT NULL,
    link text,
    read boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;


--
-- Name: nutrition_recommendations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nutrition_recommendations (
    id integer NOT NULL,
    "athleteId" integer NOT NULL,
    calories integer NOT NULL,
    protein integer NOT NULL,
    carbs integer NOT NULL,
    fat integer NOT NULL,
    hydration double precision NOT NULL,
    focus text NOT NULL,
    "preMeal" text NOT NULL,
    "postMeal" text NOT NULL,
    notes text NOT NULL,
    "basedOnLoad" double precision,
    "alertLevel" text,
    "generatedAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: nutrition_recommendations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.nutrition_recommendations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: nutrition_recommendations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.nutrition_recommendations_id_seq OWNED BY public.nutrition_recommendations.id;


--
-- Name: session; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session (
    id text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    token text NOT NULL,
    "createdAt" timestamp(3) without time zone NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL,
    "ipAddress" text,
    "userAgent" text,
    "userId" text NOT NULL
);


--
-- Name: verification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verification (
    id text NOT NULL,
    identifier text NOT NULL,
    value text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "createdAt" timestamp(3) without time zone,
    "updatedAt" timestamp(3) without time zone
);


--
-- Name: Admin id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Admin" ALTER COLUMN id SET DEFAULT nextval('public."Admin_id_seq"'::regclass);


--
-- Name: Athlete id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Athlete" ALTER COLUMN id SET DEFAULT nextval('public."Athlete_id_seq"'::regclass);


--
-- Name: AthleteMeasurement id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AthleteMeasurement" ALTER COLUMN id SET DEFAULT nextval('public."AthleteMeasurement_id_seq"'::regclass);


--
-- Name: AthleteSessionData id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AthleteSessionData" ALTER COLUMN id SET DEFAULT nextval('public."AthleteSessionData_id_seq"'::regclass);


--
-- Name: Coach id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Coach" ALTER COLUMN id SET DEFAULT nextval('public."Coach_id_seq"'::regclass);


--
-- Name: Group id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Group" ALTER COLUMN id SET DEFAULT nextval('public."Group_id_seq"'::regclass);


--
-- Name: TrainingSession id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrainingSession" ALTER COLUMN id SET DEFAULT nextval('public."TrainingSession_id_seq"'::regclass);


--
-- Name: athlete_conditions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_conditions ALTER COLUMN id SET DEFAULT nextval('public.athlete_conditions_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);


--
-- Name: nutrition_recommendations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nutrition_recommendations ALTER COLUMN id SET DEFAULT nextval('public.nutrition_recommendations_id_seq'::regclass);


--
-- Data for Name: Admin; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Admin" (id, "userId", "superAdmin", "createdAt", "updatedAt") FROM stdin;
1	cmob68msh0000g9cqi1ozbmg2	t	2026-04-23 07:39:54.68	2026-04-23 07:39:54.68
\.


--
-- Data for Name: Athlete; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Athlete" (id, "userId", "coachId", "groupId", "ageCategory", age, "esp32Port", "polarDeviceId", "createdAt", "updatedAt") FROM stdin;
1	cmob68myd0002g9cq9mru95fk	1	1	U15	\N	\N	\N	2026-04-23 07:39:54.872	2026-04-23 07:39:54.872
2	cmob68n0h0003g9cqy137edpj	1	1	U15	\N	\N	\N	2026-04-23 07:39:54.945	2026-04-23 07:39:54.945
3	cmob68n2f0004g9cqgsp1n95m	1	1	U15	\N	\N	\N	2026-04-23 07:39:55.017	2026-04-23 07:39:55.017
4	cmob68n4j0005g9cq6xnfx23p	1	1	U15	\N	\N	\N	2026-04-23 07:39:55.096	2026-04-23 07:39:55.096
5	cmob68n6p0006g9cqavvscb1h	1	1	U15	\N	\N	\N	2026-04-23 07:39:55.174	2026-04-23 07:39:55.174
6	cmob68n9w0007g9cqzh299ktz	1	2	U17	\N	\N	\N	2026-04-23 07:39:55.289	2026-04-23 07:39:55.289
7	cmob68nc10008g9cqw4rf5ymw	1	2	U17	\N	\N	\N	2026-04-23 07:39:55.365	2026-04-23 07:39:55.365
8	cmob68ne30009g9cq4kq5iqtj	1	2	U17	\N	\N	\N	2026-04-23 07:39:55.439	2026-04-23 07:39:55.439
9	cmob68ng5000ag9cqub9advgj	1	2	U17	\N	\N	\N	2026-04-23 07:39:55.516	2026-04-23 07:39:55.516
10	cmob68nic000bg9cqlp098lmf	1	2	U17	\N	\N	\N	2026-04-23 07:39:55.589	2026-04-23 07:39:55.589
11	cmob68nkb000cg9cqn49xmbuc	1	2	U17	\N	\N	\N	2026-04-23 07:39:55.661	2026-04-23 07:39:55.661
12	cmob68nmv000dg9cq3nzybj3w	1	3	U19	\N	\N	\N	2026-04-23 07:39:55.753	2026-04-23 07:39:55.753
13	cmob68nou000eg9cq6cwttkqq	1	3	U19	\N	\N	\N	2026-04-23 07:39:55.826	2026-04-23 07:39:55.826
14	cmob68nqy000fg9cq87obsjbk	1	3	U19	\N	\N	\N	2026-04-23 07:39:55.902	2026-04-23 07:39:55.902
15	cmob68nt3000gg9cqnbjj23m9	1	3	U19	\N	\N	\N	2026-04-23 07:39:55.983	2026-04-23 07:39:55.983
16	cmob68nvb000hg9cqlz41wux8	1	3	U19	\N	\N	\N	2026-04-23 07:39:56.059	2026-04-23 07:39:56.059
17	cmob68nxz000ig9cqjhjc1lou	1	4	SENIOR	\N	\N	\N	2026-04-23 07:39:56.158	2026-04-23 07:39:56.158
18	cmob68o06000jg9cqa59mqs0u	1	4	SENIOR	\N	\N	\N	2026-04-23 07:39:56.231	2026-04-23 07:39:56.231
19	cmob68o27000kg9cq7a2dgih4	1	4	SENIOR	\N	\N	\N	2026-04-23 07:39:56.306	2026-04-23 07:39:56.306
20	cmob68o49000lg9cqtxhb1yx7	1	4	SENIOR	\N	\N	\N	2026-04-23 07:39:56.382	2026-04-23 07:39:56.382
21	cmob68o6g000mg9cqqc34c3s6	1	4	SENIOR	\N	\N	\N	2026-04-23 07:39:56.46	2026-04-23 07:39:56.46
22	cmob68o8j000ng9cqxzvxbryy	1	4	SENIOR	\N	\N	\N	2026-04-23 07:39:56.537	2026-04-23 07:39:56.537
\.


--
-- Data for Name: AthleteMeasurement; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."AthleteMeasurement" (id, "athleteId", date, height, weight, "fatPercent", "fatMass", "fatFreeMass", "muscleMass", bmi, "metabolicAge", "createdAt", "updatedAt") FROM stdin;
1	1	2026-03-24 08:00:00	165	54	13.3	7.18	46.82	34.93	19.83	14	2026-04-23 07:39:54.876	2026-04-23 07:39:54.876
2	1	2026-04-18 07:00:00	165	54.3	14.4	7.82	46.48	34.86	19.94	13	2026-04-23 07:39:54.876	2026-04-23 07:39:54.876
3	2	2026-03-24 08:00:00	163	52	10.6	5.51	46.49	35.29	19.57	13	2026-04-23 07:39:54.948	2026-04-23 07:39:54.948
4	2	2026-04-18 07:00:00	163	51.1	11.2	5.72	45.38	32.72	19.23	15	2026-04-23 07:39:54.948	2026-04-23 07:39:54.948
5	3	2026-03-24 08:00:00	167	56	14.4	8.06	47.94	35.72	20.08	15	2026-04-23 07:39:55.02	2026-04-23 07:39:55.02
6	3	2026-04-18 07:00:00	167	54.8	13.6	7.45	47.35	35.61	19.65	12	2026-04-23 07:39:55.02	2026-04-23 07:39:55.02
7	4	2026-03-24 08:00:00	161	51	15.5	7.91	43.09	31.58	19.68	13	2026-04-23 07:39:55.1	2026-04-23 07:39:55.1
8	4	2026-04-18 07:00:00	161	52.1	16.1	8.39	43.71	33.18	20.1	14	2026-04-23 07:39:55.1	2026-04-23 07:39:55.1
9	5	2026-03-24 08:00:00	168	57	11.2	6.38	50.62	36.8	20.2	19	2026-04-23 07:39:55.179	2026-04-23 07:39:55.179
10	5	2026-04-18 07:00:00	168	58.1	16.8	9.76	48.34	37.32	20.59	14	2026-04-23 07:39:55.179	2026-04-23 07:39:55.179
11	6	2026-03-24 08:00:00	174	65	12.8	8.32	56.68	44.04	21.47	13	2026-04-23 07:39:55.292	2026-04-23 07:39:55.292
12	6	2026-04-18 07:00:00	174	65.7	9.2	6.04	59.66	44.98	21.7	12	2026-04-23 07:39:55.292	2026-04-23 07:39:55.292
13	7	2026-03-24 08:00:00	172	63	9.5	5.99	57.01	42.02	21.3	12	2026-04-23 07:39:55.367	2026-04-23 07:39:55.367
14	7	2026-04-18 07:00:00	172	63.9	11.8	7.54	56.36	43.79	21.6	17	2026-04-23 07:39:55.367	2026-04-23 07:39:55.367
15	8	2026-03-24 08:00:00	176	68	16.5	11.22	56.78	42.7	21.95	12	2026-04-23 07:39:55.441	2026-04-23 07:39:55.441
16	8	2026-04-18 07:00:00	176	68.4	12.5	8.55	59.85	43.15	22.08	19	2026-04-23 07:39:55.441	2026-04-23 07:39:55.441
17	9	2026-03-24 08:00:00	173	64	10.6	6.78	57.22	42.86	21.38	20	2026-04-23 07:39:55.518	2026-04-23 07:39:55.518
18	9	2026-04-18 07:00:00	173	63.1	15	9.46	53.64	40.39	21.08	20	2026-04-23 07:39:55.518	2026-04-23 07:39:55.518
19	10	2026-03-24 08:00:00	170	62	16.3	10.11	51.89	37.78	21.45	17	2026-04-23 07:39:55.591	2026-04-23 07:39:55.591
20	10	2026-04-18 07:00:00	170	61.8	15.3	9.46	52.34	38.1	21.38	12	2026-04-23 07:39:55.591	2026-04-23 07:39:55.591
21	11	2026-03-24 08:00:00	175	67	12	8.04	58.96	45.64	21.88	17	2026-04-23 07:39:55.663	2026-04-23 07:39:55.663
22	11	2026-04-18 07:00:00	175	65.7	14.1	9.26	56.44	41.71	21.45	16	2026-04-23 07:39:55.663	2026-04-23 07:39:55.663
23	12	2026-03-24 08:00:00	179	72	13.6	9.79	62.21	46.78	22.47	14	2026-04-23 07:39:55.755	2026-04-23 07:39:55.755
24	12	2026-04-18 07:00:00	179	72.4	15.7	11.37	61.03	46.26	22.6	18	2026-04-23 07:39:55.755	2026-04-23 07:39:55.755
25	13	2026-03-24 08:00:00	177	70	12.6	8.82	61.18	44.97	22.34	14	2026-04-23 07:39:55.83	2026-04-23 07:39:55.83
26	13	2026-04-18 07:00:00	177	71	16.7	11.86	59.14	43.7	22.66	19	2026-04-23 07:39:55.83	2026-04-23 07:39:55.83
27	14	2026-03-24 08:00:00	181	74	10.7	7.92	66.08	49.23	22.59	19	2026-04-23 07:39:55.906	2026-04-23 07:39:55.906
28	14	2026-04-18 07:00:00	181	74.9	16.3	12.21	62.69	45.39	22.86	14	2026-04-23 07:39:55.906	2026-04-23 07:39:55.906
29	15	2026-03-24 08:00:00	178	71	13.1	9.3	61.7	45.72	22.41	12	2026-04-23 07:39:55.986	2026-04-23 07:39:55.986
30	15	2026-04-18 07:00:00	178	69.7	10.2	7.11	62.59	46.32	22	16	2026-04-23 07:39:55.986	2026-04-23 07:39:55.986
31	16	2026-03-24 08:00:00	180	73	13.6	9.93	63.07	48.06	22.53	14	2026-04-23 07:39:56.063	2026-04-23 07:39:56.063
32	16	2026-04-18 07:00:00	180	71.8	13	9.33	62.47	46.48	22.16	14	2026-04-23 07:39:56.063	2026-04-23 07:39:56.063
33	17	2026-03-24 08:00:00	183	78	13	10.14	67.86	52.12	23.29	17	2026-04-23 07:39:56.162	2026-04-23 07:39:56.162
34	17	2026-04-18 07:00:00	183	79.1	15	11.87	67.23	49.35	23.62	18	2026-04-23 07:39:56.162	2026-04-23 07:39:56.162
35	18	2026-03-24 08:00:00	181	76	9.9	7.52	68.48	50.61	23.2	20	2026-04-23 07:39:56.235	2026-04-23 07:39:56.235
36	18	2026-04-18 07:00:00	181	76.7	16.5	12.66	64.04	47.26	23.41	13	2026-04-23 07:39:56.235	2026-04-23 07:39:56.235
37	19	2026-03-24 08:00:00	185	80	13.7	10.96	69.04	53.44	23.37	15	2026-04-23 07:39:56.308	2026-04-23 07:39:56.308
38	19	2026-04-18 07:00:00	185	80.9	10.4	8.41	72.49	56.47	23.64	18	2026-04-23 07:39:56.308	2026-04-23 07:39:56.308
39	20	2026-03-24 08:00:00	179	74	15.6	11.54	62.46	45.35	23.1	17	2026-04-23 07:39:56.385	2026-04-23 07:39:56.385
40	20	2026-04-18 07:00:00	179	74.2	12.9	9.57	64.63	47.37	23.16	19	2026-04-23 07:39:56.385	2026-04-23 07:39:56.385
41	21	2026-03-24 08:00:00	182	77	13	10.01	66.99	49.71	23.25	15	2026-04-23 07:39:56.462	2026-04-23 07:39:56.462
42	21	2026-04-18 07:00:00	182	76.4	15.1	11.54	64.86	50.53	23.06	20	2026-04-23 07:39:56.462	2026-04-23 07:39:56.462
43	22	2026-03-24 08:00:00	184	79	11.3	8.93	70.07	52.2	23.33	12	2026-04-23 07:39:56.54	2026-04-23 07:39:56.54
44	22	2026-04-18 07:00:00	184	78.6	14.9	11.71	66.89	49.97	23.22	17	2026-04-23 07:39:56.54	2026-04-23 07:39:56.54
\.


--
-- Data for Name: AthleteSessionData; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."AthleteSessionData" (id, "sessionId", "athleteId", "cardioLoad", "muscleLoad", "tlScore", distance, "maxSpeed", "sprintCount", "hrAvg", "hrMax", hrv, vo2max, "vo2maxLevel", "alertLevel", conclusion, "avgBodyTemp", "createdAt", "updatedAt") FROM stdin;
1	1	1	300.2	263	463.5	8.2	22.4	13	157.6	170.6	69.2	54.5	0.87	ACCUMULATION	\N	\N	2026-04-23 07:39:55.189	2026-04-23 07:39:55.189
2	1	2	346.7	273	466.6	8.4	22.7	18	152	187.1	77.5	53.9	0.87	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.189	2026-04-23 07:39:55.189
3	1	3	230.1	145.1	501.4	7.7	26.2	9	164.7	185.4	64.2	46.9	1.13	NORMAL	\N	\N	2026-04-23 07:39:55.189	2026-04-23 07:39:55.189
4	1	4	289.9	200.7	342	9	28.6	15	163.9	188.2	66.6	47	1.06	ACCUMULATION	\N	\N	2026-04-23 07:39:55.189	2026-04-23 07:39:55.189
5	1	5	243.6	276.2	545.4	8	28.7	9	161.6	171.7	76.4	45.8	1.19	NORMAL	\N	\N	2026-04-23 07:39:55.189	2026-04-23 07:39:55.189
6	2	1	212.9	224.9	454.8	6.5	26.9	13	159.3	179.9	79.5	54.1	1.16	NORMAL	\N	\N	2026-04-23 07:39:55.199	2026-04-23 07:39:55.199
7	2	2	208.7	203.7	452.8	6.9	26.7	12	166.8	191.5	58.9	54.2	1.14	NORMAL	\N	\N	2026-04-23 07:39:55.199	2026-04-23 07:39:55.199
8	2	3	208.6	203.5	452.7	6.8	25	16	151.9	190.4	62.3	54.8	1.16	NORMAL	\N	\N	2026-04-23 07:39:55.199	2026-04-23 07:39:55.199
9	2	4	310	182.1	371.4	7.7	24.6	9	160.5	172.6	63.3	53.4	1.11	ACCUMULATION	\N	\N	2026-04-23 07:39:55.199	2026-04-23 07:39:55.199
10	2	5	329	254.8	484.5	7.2	27.4	11	149.8	170.3	58.5	50.9	1.01	ACCUMULATION	\N	\N	2026-04-23 07:39:55.199	2026-04-23 07:39:55.199
11	3	1	199.7	262.7	369.4	7	22.9	14	170	178.5	54.3	53.1	0.85	NORMAL	\N	\N	2026-04-23 07:39:55.206	2026-04-23 07:39:55.206
12	3	2	341.3	134.6	565.4	8.1	24.2	8	168	183.3	53	50.6	1.11	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.206	2026-04-23 07:39:55.206
13	3	3	292	186	393.3	7.4	22.8	14	161.7	170.6	57	47.2	1.2	ACCUMULATION	\N	\N	2026-04-23 07:39:55.206	2026-04-23 07:39:55.206
14	3	4	210.1	277.5	442.7	8.7	23.3	8	161.9	174.2	64.2	45	1.01	NORMAL	\N	\N	2026-04-23 07:39:55.206	2026-04-23 07:39:55.206
15	3	5	332.6	249	476.8	7.4	23.9	11	172	183.8	53.5	48.9	0.85	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.206	2026-04-23 07:39:55.206
16	4	1	210.1	256.8	487.8	7.3	26.4	14	162	183.5	74.1	50.7	1.11	NORMAL	\N	\N	2026-04-23 07:39:55.214	2026-04-23 07:39:55.214
17	4	2	213.5	173.7	478.2	8.3	24	8	173.1	180.2	64.3	48.6	1.08	NORMAL	\N	\N	2026-04-23 07:39:55.214	2026-04-23 07:39:55.214
18	4	3	246.6	239.3	340.5	8.2	23.8	18	164.4	187.9	72	52.5	1.17	NORMAL	\N	\N	2026-04-23 07:39:55.214	2026-04-23 07:39:55.214
19	4	4	262.9	273.5	516.1	7.4	28.3	10	161	181.4	66.1	52.5	1.12	NORMAL	\N	\N	2026-04-23 07:39:55.214	2026-04-23 07:39:55.214
20	4	5	279.1	288.5	446.3	7.7	23.7	16	168.5	176.9	62.7	46.6	1.03	NORMAL	\N	\N	2026-04-23 07:39:55.214	2026-04-23 07:39:55.214
21	5	6	397.2	260.2	510.9	10	27	16	155.5	181.1	61.3	49.4	1	ACCUMULATION	\N	\N	2026-04-23 07:39:55.666	2026-04-23 07:39:55.666
22	5	7	352.8	246.6	517.9	7.9	30.4	17	151	176.7	64.3	48.2	1.14	ACCUMULATION	\N	\N	2026-04-23 07:39:55.666	2026-04-23 07:39:55.666
23	5	8	233.7	196.8	648.8	8.2	27.6	18	163.4	178.5	63.9	54.3	1.05	NORMAL	\N	\N	2026-04-23 07:39:55.666	2026-04-23 07:39:55.666
24	5	9	252.3	192.6	451.4	7.6	24.8	10	167	173	65.2	55.8	1.11	NORMAL	\N	\N	2026-04-23 07:39:55.666	2026-04-23 07:39:55.666
25	5	10	328.6	170.1	586.9	9.1	29.8	21	153.1	173.9	52.1	57.2	0.99	NORMAL	\N	\N	2026-04-23 07:39:55.666	2026-04-23 07:39:55.666
26	5	11	417.4	154.1	573.6	9.1	26.7	19	167.4	180.5	72.9	53.1	1.13	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.666	2026-04-23 07:39:55.666
27	6	6	368.5	183.6	593.1	8.5	25.7	16	159.8	177	64.9	56.5	1.04	ACCUMULATION	\N	\N	2026-04-23 07:39:55.672	2026-04-23 07:39:55.672
28	6	7	283.6	314.3	450.4	7.9	27.7	10	168.7	183.5	62.4	50.7	0.99	NORMAL	\N	\N	2026-04-23 07:39:55.672	2026-04-23 07:39:55.672
29	6	8	227.8	278.9	370.2	8.2	28.7	13	164.3	176.2	63	52.9	0.99	NORMAL	\N	\N	2026-04-23 07:39:55.672	2026-04-23 07:39:55.672
30	6	9	346.3	197.8	393.8	8.1	29.9	12	162.8	180	65.8	54.6	0.82	ACCUMULATION	\N	\N	2026-04-23 07:39:55.672	2026-04-23 07:39:55.672
31	6	10	297.3	211.9	437.2	7.9	30.6	20	163.6	172.1	66.6	48.5	0.97	NORMAL	\N	\N	2026-04-23 07:39:55.672	2026-04-23 07:39:55.672
32	6	11	413.8	255.4	563.3	9.4	30.1	20	155.6	183.9	58.2	50.3	0.96	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.672	2026-04-23 07:39:55.672
33	7	6	355.1	271.7	597.6	9.9	24.9	16	168.1	180.9	66.2	57.7	1.12	ACCUMULATION	\N	\N	2026-04-23 07:39:55.676	2026-04-23 07:39:55.676
34	7	7	275.7	233.1	454.6	7.6	29.1	10	179.4	184.8	70.1	53.2	1.04	NORMAL	\N	\N	2026-04-23 07:39:55.676	2026-04-23 07:39:55.676
35	7	8	280.5	172.4	513.8	8.1	28.7	12	163.1	182.4	65.5	48.6	1.04	NORMAL	\N	\N	2026-04-23 07:39:55.676	2026-04-23 07:39:55.676
36	7	9	313.8	220.4	443.9	7.6	29	16	178.7	188.3	61.2	54.6	1.15	NORMAL	\N	\N	2026-04-23 07:39:55.676	2026-04-23 07:39:55.676
37	7	10	441.4	283.6	453.6	8	29.9	18	174.9	188.5	57.5	52.6	0.84	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.676	2026-04-23 07:39:55.676
38	7	11	376	316.8	497.4	8.1	25	16	159.4	180.3	63.2	56.4	1.02	ACCUMULATION	\N	\N	2026-04-23 07:39:55.676	2026-04-23 07:39:55.676
39	8	6	244.4	292.6	410	7.7	24.3	22	164	189.8	70.6	48.3	1.17	NORMAL	\N	\N	2026-04-23 07:39:55.682	2026-04-23 07:39:55.682
40	8	7	431.4	164.4	664	7.6	27.9	17	168.6	186.7	50.1	48.4	0.97	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.682	2026-04-23 07:39:55.682
41	8	8	437.1	278.4	439.3	9.2	24.5	13	162.4	172.2	52.6	53.9	0.91	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.682	2026-04-23 07:39:55.682
42	8	9	284.2	244.4	609.8	8.4	25.9	15	163.3	192.5	58.9	53.9	1.16	NORMAL	\N	\N	2026-04-23 07:39:55.682	2026-04-23 07:39:55.682
43	8	10	444.4	241.7	576.3	8.6	27	12	171.1	175.9	52.9	52.3	1.1	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:55.682	2026-04-23 07:39:55.682
44	8	11	239	238.1	450	9.8	25.4	22	164.1	190.4	62.3	57	0.99	NORMAL	\N	\N	2026-04-23 07:39:55.682	2026-04-23 07:39:55.682
45	9	12	376.7	230.7	628.9	10.3	32.3	20	161.7	183.8	67.8	58.1	0.8	NORMAL	\N	\N	2026-04-23 07:39:56.068	2026-04-23 07:39:56.068
46	9	13	310.3	189	509.1	9.5	31.1	12	157.1	181.6	71.7	56.6	0.88	NORMAL	\N	\N	2026-04-23 07:39:56.068	2026-04-23 07:39:56.068
47	9	14	423.5	193.6	571.9	10.1	30.8	21	152.9	191.4	64.8	58.6	0.86	ACCUMULATION	\N	\N	2026-04-23 07:39:56.068	2026-04-23 07:39:56.068
48	9	15	388.2	243.9	603.8	10.3	27.8	20	165.5	186	50.9	61.7	1.01	NORMAL	\N	\N	2026-04-23 07:39:56.068	2026-04-23 07:39:56.068
49	9	16	432.9	350.8	632.2	10	29.7	26	171.9	174.7	61.4	61.1	1.01	ACCUMULATION	\N	\N	2026-04-23 07:39:56.068	2026-04-23 07:39:56.068
50	10	12	405	270.4	629.1	9.3	30.7	22	155.4	179.8	52.9	55.9	1.16	ACCUMULATION	\N	\N	2026-04-23 07:39:56.072	2026-04-23 07:39:56.072
51	10	13	305	359.8	613.6	9.5	27	18	171.7	188	49.4	53.3	0.88	NORMAL	\N	\N	2026-04-23 07:39:56.072	2026-04-23 07:39:56.072
52	10	14	279	319.6	488.2	9.3	28.8	17	158.9	188.4	53.9	52	1.18	NORMAL	\N	\N	2026-04-23 07:39:56.072	2026-04-23 07:39:56.072
53	10	15	437.7	350.8	720	9.4	27.5	23	163.9	182	54.4	58.1	0.9	ACCUMULATION	\N	\N	2026-04-23 07:39:56.072	2026-04-23 07:39:56.072
54	10	16	325.1	186.8	418.7	10.1	29.1	23	163.8	182.1	54.7	54.8	0.9	NORMAL	\N	\N	2026-04-23 07:39:56.072	2026-04-23 07:39:56.072
55	11	12	453.6	260.1	709.8	9.9	28.3	20	181.7	176.6	56.4	50.4	1.03	ACCUMULATION	\N	\N	2026-04-23 07:39:56.076	2026-04-23 07:39:56.076
56	11	13	321.2	329.2	590	10.4	26.1	23	180	175.2	52.8	56	1.06	NORMAL	\N	\N	2026-04-23 07:39:56.076	2026-04-23 07:39:56.076
57	11	14	465.8	325.1	506.3	9.1	30.7	17	176.1	175.9	62.9	56	0.96	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.076	2026-04-23 07:39:56.076
58	11	15	413.7	268.1	651.3	9.3	32.7	21	170.2	178.7	50.6	51.7	1.06	ACCUMULATION	\N	\N	2026-04-23 07:39:56.076	2026-04-23 07:39:56.076
59	11	16	366.4	271.5	573.9	9.8	29	20	178.7	191.8	52.8	53.4	1.19	NORMAL	\N	\N	2026-04-23 07:39:56.076	2026-04-23 07:39:56.076
60	12	12	377.3	210.3	750.6	10.6	26.1	17	179.6	181.2	59.4	58	1	NORMAL	\N	\N	2026-04-23 07:39:56.082	2026-04-23 07:39:56.082
61	12	13	315.2	304.6	579.1	8.7	29.4	19	164.5	178.1	61.1	50.2	0.97	NORMAL	\N	\N	2026-04-23 07:39:56.082	2026-04-23 07:39:56.082
62	12	14	412.7	322.5	717.5	10.5	29.7	19	163.9	186.6	61.1	59.3	0.84	ACCUMULATION	\N	\N	2026-04-23 07:39:56.082	2026-04-23 07:39:56.082
63	12	15	496.7	358.5	565.7	10.2	27.7	14	177.6	183.4	62.4	60	1.05	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.082	2026-04-23 07:39:56.082
64	12	16	504.9	251.4	509.4	9	27.3	15	167.5	192.9	57	58.6	1.08	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.082	2026-04-23 07:39:56.082
65	13	17	452.9	386.3	486	11.6	29.1	27	159.1	179.5	59.7	57.3	1	ACCUMULATION	\N	\N	2026-04-23 07:39:56.546	2026-04-23 07:39:56.546
66	13	18	536.1	375.1	668.2	10.5	31.9	27	157.8	176.1	53.6	64.5	1.06	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.546	2026-04-23 07:39:56.546
67	13	19	317.2	398.6	574.6	12.4	31.7	21	167.2	191.7	56.5	55.8	1.19	NORMAL	\N	\N	2026-04-23 07:39:56.546	2026-04-23 07:39:56.546
68	13	20	513.1	255.9	535.5	11	32.4	20	163.7	188.4	64.4	52.8	0.92	ACCUMULATION	\N	\N	2026-04-23 07:39:56.546	2026-04-23 07:39:56.546
69	13	21	318.6	352.6	543.9	10	28.9	25	156.1	190	60.7	53.3	1.12	NORMAL	\N	\N	2026-04-23 07:39:56.546	2026-04-23 07:39:56.546
70	13	22	527.6	296.8	756.8	10.5	27.3	24	158	191.6	62	52.8	1.11	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.546	2026-04-23 07:39:56.546
71	14	17	535.4	307.7	649.9	10.4	30.2	21	161	186.2	61.9	60.7	1.19	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.552	2026-04-23 07:39:56.552
72	14	18	472.8	378.4	522	11	28.8	24	156.7	183	49.3	64.9	1.12	ACCUMULATION	\N	\N	2026-04-23 07:39:56.552	2026-04-23 07:39:56.552
73	14	19	423.3	325.6	530.2	11.4	29	14	158.5	186.7	64.4	53.5	1.11	NORMAL	\N	\N	2026-04-23 07:39:56.552	2026-04-23 07:39:56.552
74	14	20	352.7	219.8	637.8	9.6	30.5	19	155.9	181.6	50.5	61.1	0.99	NORMAL	\N	\N	2026-04-23 07:39:56.552	2026-04-23 07:39:56.552
75	14	21	339.8	316.7	578.5	10.3	33	19	157	175.8	61	60.5	0.99	NORMAL	\N	\N	2026-04-23 07:39:56.552	2026-04-23 07:39:56.552
76	14	22	310.5	324.7	702.1	11.1	30.1	27	172.3	176.9	47.9	53	1.06	NORMAL	\N	\N	2026-04-23 07:39:56.552	2026-04-23 07:39:56.552
77	15	17	357	310.3	552.8	11.2	29.1	22	164.3	176.1	51.6	53.3	1.04	NORMAL	\N	\N	2026-04-23 07:39:56.556	2026-04-23 07:39:56.556
78	15	18	432.6	334.1	665.6	10.8	28.6	17	177.2	178.4	62.6	54.7	1.09	NORMAL	\N	\N	2026-04-23 07:39:56.556	2026-04-23 07:39:56.556
79	15	19	395.8	386.2	633.2	10.9	27.4	23	163.5	187.3	49.8	57.5	0.86	NORMAL	\N	\N	2026-04-23 07:39:56.556	2026-04-23 07:39:56.556
80	15	20	470.9	278.7	798.1	12.5	27.9	19	169.9	187.1	63.6	60.2	1.02	ACCUMULATION	\N	\N	2026-04-23 07:39:56.556	2026-04-23 07:39:56.556
81	15	21	325.1	299.8	530.8	10.4	31.4	14	182.2	192.3	60.5	62	1.09	NORMAL	\N	\N	2026-04-23 07:39:56.556	2026-04-23 07:39:56.556
82	15	22	444.7	345.7	710.2	11	27.7	15	179.9	195.3	48.3	56.8	0.97	NORMAL	\N	\N	2026-04-23 07:39:56.556	2026-04-23 07:39:56.556
83	16	17	469.8	261.5	781.5	9.7	28.9	16	163.9	193.1	58.1	54.8	0.94	ACCUMULATION	\N	\N	2026-04-23 07:39:56.563	2026-04-23 07:39:56.563
84	16	18	391.8	424	802.3	10.3	28.5	20	183.7	177.3	44.3	64.4	0.91	NORMAL	\N	\N	2026-04-23 07:39:56.563	2026-04-23 07:39:56.563
85	16	19	368.6	394.1	656.1	9.7	30.3	22	184.4	175.6	49.6	54.7	1.11	NORMAL	\N	\N	2026-04-23 07:39:56.563	2026-04-23 07:39:56.563
86	16	20	422.3	345.2	537.7	10	33.4	21	165.9	185.1	39.7	58.8	0.89	NORMAL	\N	\N	2026-04-23 07:39:56.563	2026-04-23 07:39:56.563
87	16	21	565.8	227.1	488.8	12	32.3	28	163.8	188.3	62.6	60.6	0.89	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.563	2026-04-23 07:39:56.563
88	16	22	565.8	361.6	820	11.8	33	23	182.3	188.8	41.3	57.3	1.07	SYSTEMIC_ALERT	\N	\N	2026-04-23 07:39:56.563	2026-04-23 07:39:56.563
\.


--
-- Data for Name: Coach; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Coach" (id, "userId", "createdAt", "updatedAt") FROM stdin;
1	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:54.757	2026-04-23 07:39:54.757
\.


--
-- Data for Name: Group; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."Group" (id, name, "ageCategory", sport, description, "coachId", "createdAt", "updatedAt") FROM stdin;
1	U15	U15	Football	\N	1	2026-04-23 07:39:54.802	2026-04-23 07:39:54.802
2	U17	U17	Football	\N	1	2026-04-23 07:39:55.217	2026-04-23 07:39:55.217
3	U19	U19	Football	\N	1	2026-04-23 07:39:55.684	2026-04-23 07:39:55.684
4	Senior	SENIOR	Football	\N	1	2026-04-23 07:39:56.084	2026-04-23 07:39:56.084
\.


--
-- Data for Name: TrainingSession; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."TrainingSession" (id, "groupId", type, date, duration, context, temperature, "weatherCondition", notes, "avgCardioLoad", "avgMuscleLoad", "avgHrPercent", "avgDistance", "avgHrv", "staffConclusions", "createdById", "createdAt", "updatedAt") FROM stdin;
1	1	TRAINING	2026-03-26 08:00:00	90	\N	16	CLEAR	\N	282.1	231.6	81.6	8.3	70.8	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.184	2026-04-23 07:39:55.184
2	1	TRAINING	2026-04-02 07:00:00	90	\N	13	CLOUDY	\N	253.8	213.8	80.4	7	64.5	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.197	2026-04-23 07:39:55.197
3	1	MATCH	2026-04-09 07:00:00	100	\N	18	CLEAR	\N	275.2	222	85.1	7.7	56.4	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.203	2026-04-23 07:39:55.203
4	1	TRAINING	2026-04-16 07:00:00	90	\N	10	RAIN	\N	242.4	246.4	84.6	7.8	67.8	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.21	2026-04-23 07:39:55.21
5	2	TRAINING	2026-03-26 08:00:00	90	\N	16	CLEAR	\N	330.3	203.4	81.4	8.7	63.3	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.664	2026-04-23 07:39:55.664
6	2	TRAINING	2026-04-02 07:00:00	90	\N	13	CLOUDY	\N	322.9	240.3	82.9	8.3	63.5	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.669	2026-04-23 07:39:55.669
7	2	MATCH	2026-04-09 07:00:00	100	\N	18	CLEAR	\N	340.4	249.6	87	8.2	63.9	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.674	2026-04-23 07:39:55.674
8	2	TRAINING	2026-04-16 07:00:00	90	\N	10	RAIN	\N	346.8	243.3	84.5	8.5	57.9	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:55.68	2026-04-23 07:39:55.68
9	3	TRAINING	2026-03-26 08:00:00	90	\N	16	CLEAR	\N	386.3	241.6	82.6	10	63.3	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.066	2026-04-23 07:39:56.066
10	3	TRAINING	2026-04-02 07:00:00	90	\N	13	CLOUDY	\N	350.4	297.5	83	9.5	53.1	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.07	2026-04-23 07:39:56.07
11	3	MATCH	2026-04-09 07:00:00	100	\N	18	CLEAR	\N	404.1	290.8	90.5	9.7	55.1	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.074	2026-04-23 07:39:56.074
12	3	TRAINING	2026-04-16 07:00:00	90	\N	10	RAIN	\N	421.4	289.5	87	9.8	60.2	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.08	2026-04-23 07:39:56.08
13	4	TRAINING	2026-03-26 08:00:00	90	\N	16	CLEAR	\N	444.3	344.2	81.8	11	59.5	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.544	2026-04-23 07:39:56.544
14	4	TRAINING	2026-04-02 07:00:00	90	\N	13	CLOUDY	\N	405.8	312.2	81.8	10.6	55.8	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.55	2026-04-23 07:39:56.55
15	4	MATCH	2026-04-09 07:00:00	100	\N	18	CLEAR	\N	404.3	325.8	88.2	11.1	56.1	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.554	2026-04-23 07:39:56.554
16	4	TRAINING	2026-04-16 07:00:00	90	\N	10	RAIN	\N	464	335.6	88.8	10.6	49.3	\N	cmob68mv20001g9cqq1gn73rb	2026-04-23 07:39:56.561	2026-04-23 07:39:56.561
\.


--
-- Data for Name: User; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public."User" (id, role, email, "emailVerified", phone, name, "firstName", "lastName", "dateOfBirth", gender, "createdAt", "updatedAt") FROM stdin;
cmob68msh0000g9cqi1ozbmg2	ADMIN	admin@athleteflow.com	t	\N	Club Admin	Club	Admin	\N	\N	2026-04-23 07:39:54.554	2026-04-23 07:39:54.554
cmob68mv20001g9cqq1gn73rb	COACH	coach@athleteflow.com	t	\N	Head Coach	Head	Coach	\N	\N	2026-04-23 07:39:54.686	2026-04-23 07:39:54.686
cmob68myd0002g9cq9mru95fk	ATHLETE	athlete@athlete.com	f	\N	Alexandru Popescu	Alexandru	Popescu	2010-07-15 21:00:00	MALE	2026-04-23 07:39:54.804	2026-04-23 07:39:54.804
cmob68n0h0003g9cqy137edpj	ATHLETE	andrei.ionescu@athleteflow.local	f	\N	Andrei Ionescu	Andrei	Ionescu	2011-10-12 21:00:00	MALE	2026-04-23 07:39:54.88	2026-04-23 07:39:54.88
cmob68n2f0004g9cqgsp1n95m	ATHLETE	bogdan.popa@athleteflow.local	f	\N	Bogdan Popa	Bogdan	Popa	2010-02-25 22:00:00	MALE	2026-04-23 07:39:54.95	2026-04-23 07:39:54.95
cmob68n4j0005g9cq6xnfx23p	ATHLETE	cristian.gheorghe@athleteflow.local	f	\N	Cristian Gheorghe	Cristian	Gheorghe	2011-11-12 22:00:00	MALE	2026-04-23 07:39:55.026	2026-04-23 07:39:55.026
cmob68n6p0006g9cqavvscb1h	ATHLETE	daniel.moldovan@athleteflow.local	f	\N	Daniel Moldovan	Daniel	Moldovan	2010-03-20 22:00:00	MALE	2026-04-23 07:39:55.104	2026-04-23 07:39:55.104
cmob68n9w0007g9cqzh299ktz	ATHLETE	florin.stan@athleteflow.local	f	\N	Florin Stan	Florin	Stan	2008-03-07 22:00:00	MALE	2026-04-23 07:39:55.218	2026-04-23 07:39:55.218
cmob68nc10008g9cqw4rf5ymw	ATHLETE	george.stoian@athleteflow.local	f	\N	George Stoian	George	Stoian	2009-10-23 21:00:00	MALE	2026-04-23 07:39:55.296	2026-04-23 07:39:55.296
cmob68ne30009g9cq4kq5iqtj	ATHLETE	ioan.constantin@athleteflow.local	f	\N	Ioan Constantin	Ioan	Constantin	2008-02-23 22:00:00	MALE	2026-04-23 07:39:55.37	2026-04-23 07:39:55.37
cmob68ng5000ag9cqub9advgj	ATHLETE	mihai.dumitru@athleteflow.local	f	\N	Mihai Dumitru	Mihai	Dumitru	2009-08-05 21:00:00	MALE	2026-04-23 07:39:55.444	2026-04-23 07:39:55.444
cmob68nic000bg9cqlp098lmf	ATHLETE	nicolae.marin@athleteflow.local	f	\N	Nicolae Marin	Nicolae	Marin	2008-04-19 21:00:00	MALE	2026-04-23 07:39:55.522	2026-04-23 07:39:55.522
cmob68nkb000cg9cqn49xmbuc	ATHLETE	radu.nistor@athleteflow.local	f	\N	Radu Nistor	Radu	Nistor	2009-03-25 22:00:00	MALE	2026-04-23 07:39:55.594	2026-04-23 07:39:55.594
cmob68nmv000dg9cq3nzybj3w	ATHLETE	stefan.dinu@athleteflow.local	f	\N	Stefan Dinu	Stefan	Dinu	2006-03-02 22:00:00	MALE	2026-04-23 07:39:55.686	2026-04-23 07:39:55.686
cmob68nou000eg9cq6cwttkqq	ATHLETE	tudor.barbu@athleteflow.local	f	\N	Tudor Barbu	Tudor	Barbu	2007-07-31 21:00:00	MALE	2026-04-23 07:39:55.757	2026-04-23 07:39:55.757
cmob68nqy000fg9cq87obsjbk	ATHLETE	vlad.draghici@athleteflow.local	f	\N	Vlad Draghici	Vlad	Draghici	2006-08-18 21:00:00	MALE	2026-04-23 07:39:55.833	2026-04-23 07:39:55.833
cmob68nt3000gg9cqnbjj23m9	ATHLETE	marian.lupu@athleteflow.local	f	\N	Marian Lupu	Marian	Lupu	2007-01-24 22:00:00	MALE	2026-04-23 07:39:55.91	2026-04-23 07:39:55.91
cmob68nvb000hg9cqlz41wux8	ATHLETE	adrian.oprea@athleteflow.local	f	\N	Adrian Oprea	Adrian	Oprea	2006-04-10 21:00:00	MALE	2026-04-23 07:39:55.99	2026-04-23 07:39:55.99
cmob68nxz000ig9cqjhjc1lou	ATHLETE	cosmin.ungureanu@athleteflow.local	f	\N	Cosmin Ungureanu	Cosmin	Ungureanu	1999-09-20 21:00:00	MALE	2026-04-23 07:39:56.086	2026-04-23 07:39:56.086
cmob68o06000jg9cqa59mqs0u	ATHLETE	dragos.matei@athleteflow.local	f	\N	Dragos Matei	Dragos	Matei	2001-02-26 22:00:00	MALE	2026-04-23 07:39:56.165	2026-04-23 07:39:56.165
cmob68o27000kg9cq7a2dgih4	ATHLETE	emil.niculescu@athleteflow.local	f	\N	Emil Niculescu	Emil	Niculescu	1998-12-18 22:00:00	MALE	2026-04-23 07:39:56.238	2026-04-23 07:39:56.238
cmob68o49000lg9cqtxhb1yx7	ATHLETE	gabriel.toma@athleteflow.local	f	\N	Gabriel Toma	Gabriel	Toma	2002-06-09 21:00:00	MALE	2026-04-23 07:39:56.312	2026-04-23 07:39:56.312
cmob68o6g000mg9cqqc34c3s6	ATHLETE	mihai.petrescu@athleteflow.local	f	\N	Mihai Petrescu	Mihai	Petrescu	1997-02-26 22:00:00	MALE	2026-04-23 07:39:56.391	2026-04-23 07:39:56.391
cmob68o8j000ng9cqxzvxbryy	ATHLETE	andrei.costache@athleteflow.local	f	\N	Andrei Costache	Andrei	Costache	2000-02-02 22:00:00	MALE	2026-04-23 07:39:56.466	2026-04-23 07:39:56.466
\.


--
-- Data for Name: account; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.account (id, "accountId", "providerId", "userId", "accessToken", "refreshToken", "idToken", "accessTokenExpiresAt", "refreshTokenExpiresAt", scope, password, "createdAt", "updatedAt") FROM stdin;
2c85bfdf-1248-4998-9f22-ec6625ccd1e9	cmob68msh0000g9cqi1ozbmg2	credential	cmob68msh0000g9cqi1ozbmg2	\N	\N	\N	\N	\N	\N	cd4c88f23d2520bea6a433a30c738242:05c7e1c1fc1d166d307eea84ec73f0f1a110e4e7fcf2b954eb7faf684f8b0196e74b5f1c7576e8785c3d13f86414048363a68be9a0349e4ec0c372b6b51b6283	2026-04-23 07:39:54.671	2026-04-23 07:39:54.671
7acf9c7f-bf64-4864-be9b-2ad17c11e043	cmob68mv20001g9cqq1gn73rb	credential	cmob68mv20001g9cqq1gn73rb	\N	\N	\N	\N	\N	\N	dda0077ae550aea07bbd50edbc456521:9862c4995889fbd03358332bf43c64d3b296a5ba12be6f219c64c2d59990e4abf258c91a296c077ce54c68d7d5ba69a4fdc2ea63752381e0e31a7e4641703623	2026-04-23 07:39:54.751	2026-04-23 07:39:54.751
0ae06faf-d6e5-45cf-9316-c858e7e61d0d	cmob68myd0002g9cq9mru95fk	credential	cmob68myd0002g9cq9mru95fk	\N	\N	\N	\N	\N	\N	06b30ee42d08f69d3657ba4145c6123c:08531361de46a52f11e84951bd31a80197e0a22e325f3d77bf9a9dc6faff31edc8e6c4bfd5effe785a70a26f1c43db7b7f6bf6033746de6f8e79d86adda0e62d	2026-04-23 07:39:54.868	2026-04-23 07:39:54.868
4c8f9ac4-4e02-4d25-8557-c849ee99e4d8	cmob68n0h0003g9cqy137edpj	credential	cmob68n0h0003g9cqy137edpj	\N	\N	\N	\N	\N	\N	654fec0f410c9687bbc7762ef95fe160:87489d34a997d2a2e4c55bba07662cabf7a1415ef9aacf606d852b44dc3b03490101557476725a49bd9955d00b9f2f89a6ba84503f5ad23a2fed42b230220636	2026-04-23 07:39:54.942	2026-04-23 07:39:54.942
77ad713c-ca6b-48e4-a747-dd9648f8b6e0	cmob68n2f0004g9cqgsp1n95m	credential	cmob68n2f0004g9cqgsp1n95m	\N	\N	\N	\N	\N	\N	fd51b50e5477f1bee8ab993205489e54:dacb7c0d25a358c005eebb2333e0478a432da4baa066bf6358963ee731eb29084ceb76e33cc924cd89b00063ab61ddf153cc61f8f575db75f2fe07900da11303	2026-04-23 07:39:55.012	2026-04-23 07:39:55.012
9b6197f8-5023-415e-ab04-2a3b5e204336	cmob68n4j0005g9cq6xnfx23p	credential	cmob68n4j0005g9cq6xnfx23p	\N	\N	\N	\N	\N	\N	d8ca8646fc717ba6081c4aba93d24ff0:42afc1234fe5df80ba462dba63db53da9d0fe02b6811a0249f43227fac392ed2478e487ead41678b70fcd170758990f89512fb97eea2251cecb197ce15ec3ae7	2026-04-23 07:39:55.09	2026-04-23 07:39:55.09
f7d46cb6-c591-4d36-b486-c48ec645b7cc	cmob68n6p0006g9cqavvscb1h	credential	cmob68n6p0006g9cqavvscb1h	\N	\N	\N	\N	\N	\N	419858508e33557670c54c64da49348c:df871865436f97609d3e5dc7963d0e23e4f4997587cfd2e65b3480366d78d2dd0ad23a514a5636f5a233fcb39cc1d1bbf2ccb798fb404c693d94b6c76f2f7cdf	2026-04-23 07:39:55.169	2026-04-23 07:39:55.169
3f6ed92c-0017-4f68-8f9f-19f00f5cca8d	cmob68n9w0007g9cqzh299ktz	credential	cmob68n9w0007g9cqzh299ktz	\N	\N	\N	\N	\N	\N	95477714581fdcfab15e10c173ca353c:689de41089fa91e47cebddfdfdfd3ff044c537e2598b40327d77dec2338e85b26edc85ea7dca423218e024f78cc3cc05a285c90f54a474cc05c6b55bb6ac6178	2026-04-23 07:39:55.284	2026-04-23 07:39:55.284
b5d0a94d-6536-40e9-bc58-5b0bde446959	cmob68nc10008g9cqw4rf5ymw	credential	cmob68nc10008g9cqw4rf5ymw	\N	\N	\N	\N	\N	\N	795af417093a119f313c075cb66f090d:b45910a6af23f1f243c76dbbd84e6937f4de19cc5a319a4539b2b8f67a29c43e727f7b01141d6f734e0aa87409050a5ecbd7f5b0f9ab23b807ac3cd9e7aa5cdb	2026-04-23 07:39:55.363	2026-04-23 07:39:55.363
48eeb9fe-79eb-490d-9a43-ab20e713f949	cmob68ne30009g9cq4kq5iqtj	credential	cmob68ne30009g9cq4kq5iqtj	\N	\N	\N	\N	\N	\N	a935caef2d4d9a5beba0af1a8724def2:489bdf2879afe80d4955138ae67faa053418377b5f20acd7c5b5023cfdc38e99e19af8a6c0d9c3985289b641172b82992b8be63161869fc8e142cdd9618dcf52	2026-04-23 07:39:55.436	2026-04-23 07:39:55.436
3a1b8842-28c2-4670-89ad-419aa08a1e0b	cmob68ng5000ag9cqub9advgj	credential	cmob68ng5000ag9cqub9advgj	\N	\N	\N	\N	\N	\N	646a4d6cb0d601190b1eeef0679cf910:5aca55c1175caca68d3916afcd33591bf11f093ca18ba57d0fcb802268c5930898f678176d2415664a93206c04ad04a9acf29c7eae2ce1281251e1724f65b5c0	2026-04-23 07:39:55.512	2026-04-23 07:39:55.512
94023934-9489-42b7-a131-e73f4a0f0b1c	cmob68nic000bg9cqlp098lmf	credential	cmob68nic000bg9cqlp098lmf	\N	\N	\N	\N	\N	\N	2cdb23369f6a7f7dd20472904fe29090:9c2e88571d634a7ada7f3703b20f575db6bb6aa6ef7b75c7fc8cd4162cfb50d2e4b634e18ba6968a390c04a1d24f5ee0f5c444db758ebda8ae7b218d1e097421	2026-04-23 07:39:55.587	2026-04-23 07:39:55.587
206a002f-7424-48b4-a71f-613ac31beaa2	cmob68nkb000cg9cqn49xmbuc	credential	cmob68nkb000cg9cqn49xmbuc	\N	\N	\N	\N	\N	\N	b8a2e0f61f1e9b5e7d6b512b776d6a45:e98fb0f8247d0c20ee56958ba6a3206336b34efd85a4dbc1838bcfe279836b759b44f4ccf86afdfb123b3bff468e98c755cb7330def68f3bc0a9722504749845	2026-04-23 07:39:55.658	2026-04-23 07:39:55.658
2e5ddd79-ffb2-4c41-a9e5-9c35fc23aa26	cmob68nmv000dg9cq3nzybj3w	credential	cmob68nmv000dg9cq3nzybj3w	\N	\N	\N	\N	\N	\N	ccdc513bed8095f5184c70b802d8b4d6:ee075d2a5ab95cb258f2f1f7f726ef3efeb22a0c86811a3b7a3143c1176725269497dce6d42671c26904ca0a1d4b5cd6c17608f2b81891c8dc20b2da54fe2d23	2026-04-23 07:39:55.749	2026-04-23 07:39:55.749
473180c1-185b-4364-b808-42c1b3a1c16c	cmob68nou000eg9cq6cwttkqq	credential	cmob68nou000eg9cq6cwttkqq	\N	\N	\N	\N	\N	\N	2379b96310e5522392df6d7ea99015ee:3d8636bccb795a9f73b575d43d288a9258ff40dac0fdd28e69a91fcd5d3ab2cd0a47391c0be03e76aad3ca8f92a12df28999acaf09b5175a7f50de471d9e11b9	2026-04-23 07:39:55.82	2026-04-23 07:39:55.82
8d7c34c0-6ab2-46a0-a72f-c1c5d29a13cd	cmob68nqy000fg9cq87obsjbk	credential	cmob68nqy000fg9cq87obsjbk	\N	\N	\N	\N	\N	\N	dfdad043d4a7c69571923893228ec08c:154f22c2b315ed774a87329b35d1541f828e0eea1faa6542b3ae17b768dde931f971d444869faf04020effbe4dd193d54c13c7bf311faec68bf0c8019cd08078	2026-04-23 07:39:55.897	2026-04-23 07:39:55.897
3b76937e-27c7-4111-af20-7f4e262b5af0	cmob68nt3000gg9cqnbjj23m9	credential	cmob68nt3000gg9cqnbjj23m9	\N	\N	\N	\N	\N	\N	98ba296f3a585bfc18a5426392a3d24a:4976fc4a2067a947b8a3885745c9a2783577652315248b0118758678ab56e4fad9f8c88678d06778fa095c7a77448160d521f996cd92c566f0ad5073c69d649b	2026-04-23 07:39:55.975	2026-04-23 07:39:55.975
d817c599-2646-460e-8bbe-ef514995d33a	cmob68nvb000hg9cqlz41wux8	credential	cmob68nvb000hg9cqlz41wux8	\N	\N	\N	\N	\N	\N	746ac6a80f5d9978b22b6954d6a6376f:f6fc48d4d3e9cc6f4504d03740292cfdf5e340c4a31982c0a53c4da21c50fd0cd0ea6773b013e00eab04d7fff22d70cd1986809a4e9de55550391526f958dbb1	2026-04-23 07:39:56.051	2026-04-23 07:39:56.051
52bbd379-e535-439c-ab06-8b55f42a9cc2	cmob68nxz000ig9cqjhjc1lou	credential	cmob68nxz000ig9cqjhjc1lou	\N	\N	\N	\N	\N	\N	e4f98a4000fd080d16c2e4b48ceb07e6:eacce930a86aaad559e7bb7e56d0e29954d8bc04c605a0bd5cb05e51422d7d844cd0579ceebccfd22478f55cd881b7ca19f43261915dc25d5380457d20709f49	2026-04-23 07:39:56.147	2026-04-23 07:39:56.147
f51e4be6-b1e2-42ee-8500-831ad08e0ece	cmob68o06000jg9cqa59mqs0u	credential	cmob68o06000jg9cqa59mqs0u	\N	\N	\N	\N	\N	\N	8e0ad46b179c2ceeee284171157392ff:d9e5ae3741b52b626321188ca64c58ca9dc729186e2f5a5e6cec0792451645bd27f1aab96e1ba26ea216633400d5f9ea1742618aa02997d6c0f020b20e54bf35	2026-04-23 07:39:56.225	2026-04-23 07:39:56.225
fc451f3f-a080-4c2e-b248-90cf60126a37	cmob68o27000kg9cq7a2dgih4	credential	cmob68o27000kg9cq7a2dgih4	\N	\N	\N	\N	\N	\N	b665b234ea2402f55713ca7346f5c0e8:6a7cba41fe9974b6af3b7023c96aef87b2cd09dbb7546e5ab72b991a42487c720ad8f2b4df730ec67c8f6273ee06731cc919b27b7a14a4a9ae099c1fc168aacc	2026-04-23 07:39:56.301	2026-04-23 07:39:56.301
58b147c1-f4ed-4c7d-8aa3-60baceaaace4	cmob68o49000lg9cqtxhb1yx7	credential	cmob68o49000lg9cqtxhb1yx7	\N	\N	\N	\N	\N	\N	939071b66cadd2422bf1cf2ff77028a8:67f3ba6095cad8504664421b3bcdb8b04cd764ee468e8da1044c8deef14900ec16b8ee703929c9bfb9bd850ec9436a914187c0fcd9608f8693b7cb74f261b257	2026-04-23 07:39:56.378	2026-04-23 07:39:56.378
8038a39d-4b28-454f-b5c0-2a9551307de6	cmob68o6g000mg9cqqc34c3s6	credential	cmob68o6g000mg9cqqc34c3s6	\N	\N	\N	\N	\N	\N	bb76bb10bf67f40099919da778c905ab:f90bee4f2a4f2e340bd90705076aae4f14ec90a922cde2bc8dd690c00fbc78f7f95912be6974f3344fef302137d081a92a45ab2a7a51e365ce5e59186c774dd3	2026-04-23 07:39:56.455	2026-04-23 07:39:56.455
0b464c60-e1fa-4ddf-b42e-7f31fa764421	cmob68o8j000ng9cqxzvxbryy	credential	cmob68o8j000ng9cqxzvxbryy	\N	\N	\N	\N	\N	\N	f318c087ae8499fb20c9f6623a0f3ca6:dc7e6d6ac440c6e1e9d5b6d64f9561e731cf04a5d9d4700036dcb13f03556609621c93ecb4367f632609a4da7d670c422bc0a2edfddb24d466c2b258efda6a3d	2026-04-23 07:39:56.532	2026-04-23 07:39:56.532
\.


--
-- Data for Name: athlete_conditions; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.athlete_conditions (id, "athleteId", date, "muscleData", "fatigueLevel", notes, "seenByCoach", "createdAt") FROM stdin;
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.notifications (id, "userId", type, message, link, read, "createdAt") FROM stdin;
\.


--
-- Data for Name: nutrition_recommendations; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.nutrition_recommendations (id, "athleteId", calories, protein, carbs, fat, hydration, focus, "preMeal", "postMeal", notes, "basedOnLoad", "alertLevel", "generatedAt", "createdAt") FROM stdin;
\.


--
-- Data for Name: session; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.session (id, "expiresAt", token, "createdAt", "updatedAt", "ipAddress", "userAgent", "userId") FROM stdin;
\.


--
-- Data for Name: verification; Type: TABLE DATA; Schema: public; Owner: -
--

COPY public.verification (id, identifier, value, "expiresAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Name: Admin_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public."Admin_id_seq"', 1, true);


--
-- Name: AthleteMeasurement_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public."AthleteMeasurement_id_seq"', 44, true);


--
-- Name: AthleteSessionData_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public."AthleteSessionData_id_seq"', 88, true);


--
-- Name: Athlete_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public."Athlete_id_seq"', 22, true);


--
-- Name: Coach_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public."Coach_id_seq"', 1, true);


--
-- Name: Group_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public."Group_id_seq"', 4, true);


--
-- Name: TrainingSession_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public."TrainingSession_id_seq"', 16, true);


--
-- Name: athlete_conditions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.athlete_conditions_id_seq', 1, false);


--
-- Name: notifications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.notifications_id_seq', 1, false);


--
-- Name: nutrition_recommendations_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.nutrition_recommendations_id_seq', 1, false);


--
-- Name: Admin Admin_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Admin"
    ADD CONSTRAINT "Admin_pkey" PRIMARY KEY (id);


--
-- Name: AthleteMeasurement AthleteMeasurement_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AthleteMeasurement"
    ADD CONSTRAINT "AthleteMeasurement_pkey" PRIMARY KEY (id);


--
-- Name: AthleteSessionData AthleteSessionData_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AthleteSessionData"
    ADD CONSTRAINT "AthleteSessionData_pkey" PRIMARY KEY (id);


--
-- Name: Athlete Athlete_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Athlete"
    ADD CONSTRAINT "Athlete_pkey" PRIMARY KEY (id);


--
-- Name: Coach Coach_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Coach"
    ADD CONSTRAINT "Coach_pkey" PRIMARY KEY (id);


--
-- Name: Group Group_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Group"
    ADD CONSTRAINT "Group_pkey" PRIMARY KEY (id);


--
-- Name: TrainingSession TrainingSession_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrainingSession"
    ADD CONSTRAINT "TrainingSession_pkey" PRIMARY KEY (id);


--
-- Name: User User_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."User"
    ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);


--
-- Name: account account_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);


--
-- Name: athlete_conditions athlete_conditions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_conditions
    ADD CONSTRAINT athlete_conditions_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: nutrition_recommendations nutrition_recommendations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nutrition_recommendations
    ADD CONSTRAINT nutrition_recommendations_pkey PRIMARY KEY (id);


--
-- Name: session session_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (id);


--
-- Name: verification verification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verification
    ADD CONSTRAINT verification_pkey PRIMARY KEY (id);


--
-- Name: Admin_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Admin_userId_key" ON public."Admin" USING btree ("userId");


--
-- Name: AthleteSessionData_sessionId_athleteId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "AthleteSessionData_sessionId_athleteId_key" ON public."AthleteSessionData" USING btree ("sessionId", "athleteId");


--
-- Name: Athlete_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Athlete_userId_key" ON public."Athlete" USING btree ("userId");


--
-- Name: Coach_userId_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "Coach_userId_key" ON public."Coach" USING btree ("userId");


--
-- Name: User_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);


--
-- Name: session_token_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX session_token_key ON public.session USING btree (token);


--
-- Name: Admin Admin_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Admin"
    ADD CONSTRAINT "Admin_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: AthleteMeasurement AthleteMeasurement_athleteId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AthleteMeasurement"
    ADD CONSTRAINT "AthleteMeasurement_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES public."Athlete"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AthleteSessionData AthleteSessionData_athleteId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AthleteSessionData"
    ADD CONSTRAINT "AthleteSessionData_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES public."Athlete"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: AthleteSessionData AthleteSessionData_sessionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."AthleteSessionData"
    ADD CONSTRAINT "AthleteSessionData_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES public."TrainingSession"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: Athlete Athlete_coachId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Athlete"
    ADD CONSTRAINT "Athlete_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES public."Coach"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Athlete Athlete_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Athlete"
    ADD CONSTRAINT "Athlete_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public."Group"(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: Athlete Athlete_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Athlete"
    ADD CONSTRAINT "Athlete_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Coach Coach_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Coach"
    ADD CONSTRAINT "Coach_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: Group Group_coachId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."Group"
    ADD CONSTRAINT "Group_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES public."Coach"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TrainingSession TrainingSession_createdById_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrainingSession"
    ADD CONSTRAINT "TrainingSession_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: TrainingSession TrainingSession_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public."TrainingSession"
    ADD CONSTRAINT "TrainingSession_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public."Group"(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: account account_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT "account_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: athlete_conditions athlete_conditions_athleteId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.athlete_conditions
    ADD CONSTRAINT "athlete_conditions_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES public."Athlete"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: notifications notifications_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: nutrition_recommendations nutrition_recommendations_athleteId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nutrition_recommendations
    ADD CONSTRAINT "nutrition_recommendations_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES public."Athlete"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: session session_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session
    ADD CONSTRAINT "session_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict Ui74QSTCu0TATNeZh4exrKRYwX4bg9ob2gKyRNPAxMlcZ7VLLgUUfclMitOsbHh

