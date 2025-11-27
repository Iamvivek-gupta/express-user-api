import { User } from "./types";

type Job = {
  id: number;
  resolve: (u: User | null) => void;
  reject: (err: any) => void;
};

export class AsyncQueue {
  private queue: Job[] = [];
  private workers: number;
  private running = 0;
  private data: Record<number, User>;

  constructor(workers = 3, initialData: Record<number, User> = {}) {
    this.workers = workers;
    this.data = { ...initialData };
  }

  public enqueue(id: number): Promise<User | null> {
    return new Promise((resolve, reject) => {
      this.queue.push({ id, resolve, reject });
      this.process();
    });
  }

  private process() {
    while (this.running < this.workers && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.running++;
      setTimeout(() => {
        try {
          const user = this.data[job.id] ?? null;
          job.resolve(user);
        } catch (err) {
          job.reject(err);
        } finally {
          this.running--;
          this.process();
        }
      }, 200);
    }
  }

  public addUser(user: User) {
    this.data[user.id] = user;
  }

  public hasUser(id: number) {
    return !!this.data[id];
  }
}
