import express from 'express';
import cors from 'cors';
import authRouter from './routes/auth.js';
import coursesRouter from './routes/courses.js';
import institutionsRouter from './routes/institutions.js';
import usersRouter from './routes/users.js';
import dictRouter from './routes/dict.js';
import leadsRouter from './routes/leads.js';
import studentsRouter from './routes/students.js';
import evaluationsRouter from './routes/evaluations.js';
import classroomsRouter from './routes/classrooms.js';
import schedulesRouter from './routes/schedules.js';
import lessonsRouter from './routes/lessons.js';
import permissionsRouter from './routes/permissions.js';
import { notFound, errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.use('/api/auth', authRouter);
  app.use('/api/courses', coursesRouter);
  app.use('/api/institutions', institutionsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/dict', dictRouter);
  app.use('/api/leads', leadsRouter);
  app.use('/api/students', studentsRouter);
  app.use('/api/evaluations', evaluationsRouter);
  app.use('/api/classrooms', classroomsRouter);
  app.use('/api/schedules', schedulesRouter);
  app.use('/api/lessons', lessonsRouter);
  app.use('/api/permissions', permissionsRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
