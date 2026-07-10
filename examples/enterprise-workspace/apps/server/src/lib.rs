//! server 库：可测试的组装层 + 内存仓储实现。
//! 生产中 PostgresRepo 会放在 crates/db，这里为了示例自包含。

use async_trait::async_trait;
use my_core::{User, UserRepo, UserService};
use std::collections::HashMap;
use std::sync::Arc;
use tokio::sync::Mutex;

/// 内存实现：仅用于演示 / 单测
pub struct InMemoryUserRepo {
    inner: Mutex<HashMap<String, User>>,
}

impl InMemoryUserRepo {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(HashMap::new()),
        }
    }
}

impl Default for InMemoryUserRepo {
    fn default() -> Self {
        Self::new()
    }
}

#[async_trait]
impl UserRepo for InMemoryUserRepo {
    async fn find_by_id(&self, id: &str) -> anyhow::Result<Option<User>> {
        let guard = self.inner.lock().await;
        Ok(guard.get(id).cloned())
    }

    async fn save(&self, user: &User) -> anyhow::Result<()> {
        let mut guard = self.inner.lock().await;
        guard.insert(user.id.clone(), user.clone());
        Ok(())
    }
}

/// 组装应用：依赖注入发生在这里
pub fn build_user_service() -> UserService {
    let repo: Arc<dyn UserRepo> = Arc::new(InMemoryUserRepo::new());
    UserService::new(repo)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn register_and_get() {
        let svc = build_user_service();
        let u = svc
            .register("u1", "Bob", "bob@example.com")
            .await
            .unwrap();
        let got = svc.get_user("u1").await.unwrap().unwrap();
        assert_eq!(got, u);
    }
}
