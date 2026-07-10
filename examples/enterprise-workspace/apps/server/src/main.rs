//! 二进制入口：只做进程级接线。
//! 运行：cargo run -p server

use my_api::{describe_routes, UserDto};
use server::build_user_service;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    println!("🚀 server starting…");
    println!("routes: {:?}", describe_routes());

    let svc = build_user_service();
    let user = svc
        .register("1", "Ada Lovelace", "ada@analytical.engine")
        .await?;

    let dto = UserDto::from(user);
    println!(
        "registered user via lib stack: {} ({})",
        dto.name, dto.email
    );
    println!("✓ bin 调用 lib · lib 调用 core · api 映射 DTO —— 企业分层演示完成");

    Ok(())
}
