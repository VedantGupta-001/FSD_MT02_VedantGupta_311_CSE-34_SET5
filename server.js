const express = require("express");
const fs = require("fs").promises;
const path = require("path");
const { randomUUID } = require("crypto");

const app = express();
const file = path.join(__dirname, "tasks.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

async function readTasks() {
  try {
    const data = await fs.readFile(file, "utf8");
    const tasks = JSON.parse(data);

    if (!Array.isArray(tasks)) {
      throw new Error("Invalid JSON data");
    }

    return tasks;
  } catch (err) {
    if (err.code === "ENOENT") {
      await fs.writeFile(file, "[]");
      return [];
    }
    throw err;
  }
}

async function saveTasks(tasks) {
  await fs.writeFile(file, JSON.stringify(tasks, null, 4));
}

// Add a task
app.post("/api/tasks", async (req, res) => {
  try {
    const { title, priority } = req.body || {};

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "Title is required" });
    }

    if (priority !== undefined && !["Low", "Medium", "High"].includes(priority)) {
      return res.status(400).json({ error: "Invalid priority" });
    }

    const tasks = await readTasks();

    const task = {
      id: randomUUID(),
      title: title.trim(),
      priority: priority || "Medium",
      done: false,
    };

    tasks.push(task);
    await saveTasks(tasks);

    res.status(201).json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List all tasks with filter
app.get("/api/tasks", async (req, res) => {
  try {
    let tasks = await readTasks();
    const status = req.query.status;

    if (status === "Pending") {
      tasks = tasks.filter((task) => !task.done);
    } else if (status === "Done") {
      tasks = tasks.filter((task) => task.done);
    } else if (status && status !== "All") {
      return res.status(400).json({ error: "Invalid filter" });
    }

    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a task
app.patch("/api/tasks/:id", async (req, res) => {
  try {
    const tasks = await readTasks();
    const task = tasks.find((t) => t.id === req.params.id);

    if (!task) {
      return res.status(404).json({ error: "Task not found" });
    }

    const { title, priority, done } = req.body || {};

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ error: "Invalid title" });
      }
      task.title = title.trim();
    }

    if (priority !== undefined) {
      if (!["Low", "Medium", "High"].includes(priority)) {
        return res.status(400).json({ error: "Invalid priority" });
      }
      task.priority = priority;
    }

    if (done !== undefined) {
      if (typeof done !== "boolean") {
        return res.status(400).json({ error: "Invalid status" });
      }
      task.done = done;
    }

    await saveTasks(tasks);
    res.json(task);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a task
app.delete("/api/tasks/:id", async (req, res) => {
  try {
    let tasks = await readTasks();
    const updatedTasks = tasks.filter((t) => t.id !== req.params.id);

    if (tasks.length === updatedTasks.length) {
      return res.status(404).json({ error: "Task not found" });
    }

    await saveTasks(updatedTasks);

    res.json({ message: "Task deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(3000, () => {
  console.log("Server running at http://localhost:3000");
});
