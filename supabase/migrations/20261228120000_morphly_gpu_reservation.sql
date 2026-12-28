-- The model can also run on an RTX 4090 at $1.34 per hour. Reserve 30 minutes at that price for each job.
update morphly_workspace.runpod_budget set per_job_micros = 670000;
