//! CLI 二进制：薄外壳，业务在 my-core。
//! 运行：cargo run -p my-cli

use my_core::User;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    let user = User::new("cli-1", "CLI User", "cli@example.com");
    println!("my-cli · demo user: {} <{}>", user.name, user.email);
    println!("提示：真实 CLI 可在此注入 InMemoryRepo + UserService");
    Ok(())
}
