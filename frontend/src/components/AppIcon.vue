<template>
  <svg
    class="app-icon"
    xmlns="http://www.w3.org/2000/svg"
    :viewBox="viewBox"
    :width="size"
    :height="size"
    :aria-hidden="title ? undefined : 'true'"
    :role="title ? 'img' : undefined"
  >
    <title v-if="title">{{ title }}</title>
    <path
      v-for="(path, index) in paths"
      :key="index"
      :d="path.d"
      :fill="mono || !path.fill ? color : path.fill"
    />
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { iconfontIcons } from '@/assets/iconfont'
import type { IconName, IconPath } from '@/assets/iconfont'

const props = withDefaults(
  defineProps<{
    /** 图标名称，见 src/assets/iconfont/index.ts 中的注册表 */
    name: IconName
    /** 图标尺寸，支持数字（px）或 CSS 长度字符串，默认 1em 跟随字号 */
    size?: string | number
    /** 单色图标颜色，默认跟随文字颜色 currentColor */
    color?: string
    /** 强制所有路径使用 color，忽略图标原始配色 */
    mono?: boolean
    /** 无障碍说明文字；传入后 svg 将带 role="img" */
    title?: string
  }>(),
  {
    size: '1em',
    color: 'currentColor',
    mono: false,
    title: '',
  },
)

const definition = computed(() => iconfontIcons[props.name])
const viewBox = computed(() => definition.value?.viewBox ?? '0 0 1024 1024')
const paths = computed<readonly IconPath[]>(() => definition.value?.paths ?? [])
</script>

<style scoped>
.app-icon {
  display: inline-block;
  vertical-align: -0.125em;
  flex-shrink: 0;
}
</style>
