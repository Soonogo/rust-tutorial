use crate::domain::user::User;
use async_trait::async_trait;

/// 六边形架构「端口」：core 只定义接口，不关心 Postgres / Redis / 内存实现。
#[async_trait]
pub trait UserRepo: Send + Sync {
    async fn find_by_id(&self, id: &str) -> anyhow::Result<Option<User>>;
    async fn save(&self, user: &User) -> anyhow::Result<()>;
}
