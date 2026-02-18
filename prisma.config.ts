export default {
  datasource: {
    url: process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public",
  },
}

