use axum::Json;
use chrono;
use serde::Serialize;
use sysinfo::{CpuExt, DiskExt, System, SystemExt};

#[derive(Serialize)]
pub struct SystemStats {
    pub cpu_usage: f32,
    pub cpu_cores: u32,
    pub ram_used_mb: u64,
    pub ram_total_mb: u64,
    pub ram_percent: f32,
    pub swap_used_mb: u64,
    pub swap_total_mb: u64,
    pub disks: Vec<DiskInfo>,
    pub uptime_secs: u64,
    pub timestamp: String,
}

#[derive(Serialize)]
pub struct DiskInfo {
    pub name: String,
    pub mount_point: String,
    pub total_space_mb: u64,
    pub available_space_mb: u64,
    pub usage_percent: f32,
    pub kind: String,
}

pub async fn get_stats() -> Json<SystemStats> {
    let mut sys = System::new_all();
    sys.refresh_cpu();
    sys.refresh_memory();

    // CPU usage - average of all CPUs
    let cpu_usage: f32 = sys
        .cpus()
        .iter()
        .map(|c| c.cpu_usage())
        .sum::<f32>()
        / sys.cpus().len() as f32;

    let ram_total = sys.total_memory();
    let ram_used = sys.used_memory();
    let ram_percent = if ram_total > 0 {
        (ram_used as f64 / ram_total as f64 * 100.0) as f32
    } else {
        0.0
    };

    let swap_total = sys.total_swap();
    let swap_used = sys.used_swap();

    // Disks - filter out device partitions, keep real filesystems
    let mut disks: Vec<DiskInfo> = sys
        .disks()
        .iter()
        .filter(|d| {
            let mount = d.mount_point().to_string_lossy();
            // Skip /dev mounted filesystems
            !mount.starts_with("/dev")
        })
        .map(|d| {
            let total = d.total_space();
            let avail = d.available_space();
            let usage = if total > 0 {
                ((total - avail) as f64 / total as f64 * 100.0) as f32
            } else {
                0.0
            };
            DiskInfo {
                name: d.name().to_string_lossy().to_string(),
                mount_point: d.mount_point().to_string_lossy().to_string(),
                total_space_mb: total / 1024 / 1024,
                available_space_mb: avail / 1024 / 1024,
                usage_percent: usage,
                kind: format!("{:?}", d.kind()),
            }
        })
        .collect();

    // Sort disks by mount point for consistent display
    disks.sort_by(|a, b| a.mount_point.cmp(&b.mount_point));

    let uptime_secs = sys.uptime();

    Json(SystemStats {
        cpu_usage: (cpu_usage * 10.0).round() / 10.0,
        cpu_cores: sys.cpus().len() as u32,
        ram_used_mb: ram_used / 1024 / 1024,
        ram_total_mb: ram_total / 1024 / 1024,
        ram_percent: (ram_percent * 10.0).round() / 10.0,
        swap_used_mb: swap_used / 1024 / 1024,
        swap_total_mb: swap_total / 1024 / 1024,
        disks,
        uptime_secs,
        timestamp: chrono::Utc::now().to_rfc3339(),
    })
}
