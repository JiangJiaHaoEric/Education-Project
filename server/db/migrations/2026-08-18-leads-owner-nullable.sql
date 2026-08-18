-- 线索跟进销售允许为空：NULL 表示待分配（校长录入或后续批量导入时不指定销售）
ALTER TABLE leads
  MODIFY COLUMN owner_id INT UNSIGNED DEFAULT NULL COMMENT '跟进销售（空=待分配）';
