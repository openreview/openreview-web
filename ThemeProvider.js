'use client'

import { AntdRegistry } from '@ant-design/nextjs-registry'
import { ConfigProvider } from 'antd'

const primaryColor = '#3e6775'
const backgroundWhite = '#fffdfa'
const orRed = '#8c1b13'
const orRedLight = '#ee8a83'
const alertRed = '#f2dede'
const subtleGray = '#616161'
const backgroundGray = '#dddddd'
const sandyBrown = '#efece3'
const darkBlue = '#2c3a4a'

const theme = {
  token: {
    borderRadius: 2,
    colorLink: primaryColor,
    fontFamily: 'Noto Sans, sans-serif',
  },
  components: {
    Tabs: {
      cardBg: sandyBrown,
      cardGutter: 5,
      itemColor: primaryColor,
      itemActiveColor: primaryColor,
      itemSelectedColor: '#555',
      itemHoverColor: 'unset',
    },
    Button: {
      colorPrimary: primaryColor,
      colorPrimaryHover: '#4f7a8a',
      colorPrimaryActive: '#2e4f5a',
      fontWeight: 700,
      borderRadius: 3,
      borderRadiusSM: 3,
    },
    Badge: {
      colorPrimary: orRed,
    },
    Select: {
      colorBorder: primaryColor,
      hoverBorderColor: '#4f7a8a',
      activeBorderColor: '#2e4f5a',
      colorBgContainer: '#fffaf4',
      lineWidth: 2,
      optionSelectedBg: primaryColor,
      optionSelectedColor: backgroundWhite,
      optionSelectedFontWeight: 400,
      colorError: orRed,
      colorErrorHover: orRed,
    },
    Input: {
      colorBorder: primaryColor,
      hoverBorderColor: '#4f7a8a',
      activeBorderColor: primaryColor,
      colorBgContainer: '#fffaf4',
      lineWidth: 2,
      colorTextPlaceholder: '#999',
      colorError: orRed,
      colorErrorBorderHover: orRed,
    },
    InputNumber: {
      colorBorder: primaryColor,
      hoverBorderColor: '#4f7a8a',
      activeBorderColor: primaryColor,
      colorBgContainer: '#fffaf4',
      lineWidth: 2,
      colorTextPlaceholder: '#999',
      colorError: orRed,
      colorErrorBorderHover: orRed,
    },
    DatePicker: {
      colorBgContainer: '#fffaf4',
      colorBorder: primaryColor,
      hoverBorderColor: '#4f7a8a',
      activeBorderColor: '#2e4f5a',
      activeShadow: '0 0 0 transparent',
      lineWidth: 2,
      borderRadius: 0,
      colorTextPlaceholder: '#999',
      colorBgElevated: '#fffaf4',
      colorPrimary: primaryColor,
      cellHoverBg: 'rgba(55, 11, 7, 0.1)',
      cellActiveWithRangeBg: 'rgba(0, 0, 255, 0.1)',
      timeColumnWidth: 56,
      timeCellHeight: 28,
      colorError: orRed,
      colorErrorBorderHover: orRed,
    },
    Checkbox: {
      colorPrimary: primaryColor,
      colorPrimaryHover: '#4f7a8a',
      colorBorder: primaryColor,
      colorBgContainer: '#fffaf4',
      lineWidth: 2,
      borderRadiusSM: 2,
    },
    Layout: {
      footerPadding: 0,
      bodyBg: backgroundWhite,
    },
    Pagination: {
      itemBg: sandyBrown,
      itemActiveBg: primaryColor,
      itemActiveColor: backgroundWhite,
      colorPrimary: sandyBrown,
      colorPrimaryHover: sandyBrown,
    },
    Modal: {
      contentBg: backgroundWhite,
      colorBgMask: 'rgba(44, 58, 74, 0.5)',
      borderRadiusLG: 0,
      boxShadow: 'none',
      titleColor: darkBlue,
      titleFontSize: 24,
      titleLineHeight: 1.35,
      fontWeightStrong: 400,
    },
    Dropdown: {
      controlItemBgHover: backgroundGray,
      borderRadiusLG: 0,
      paddingBlock: 4,
    },
    Drawer: {
      colorBgElevated: orRed,
    },
    Alert: {
      colorInfoBg: backgroundGray,
      colorText: subtleGray,
      colorError: orRed,
      colorErrorBg: alertRed,
      colorErrorBorder: orRedLight,
    },
    Descriptions: {
      paddingXs: 4,
    },
    Table: {
      headerBg: sandyBrown,
      headerColor: darkBlue,
      colorBgContainer: backgroundWhite,
    },
    Notification: {
      colorErrorBg: alertRed,
      colorSuccessBg: '#dff0d8',
      colorInfoBg: '#dff0d8',
      width: '80vw',
    },
    Table: {
      colorBgContainer: 'transparent',
      headerBg: 'transparent',
      headerSplitColor: 'transparent',
      rowHoverBg: 'transparent',
      borderColor: backgroundGray,
    },
    Tooltip: {
      colorBgSpotlight: 'rgba(44, 58, 74, 0.9)',
    },
    Switch: {
      colorPrimary: primaryColor,
      colorPrimaryHover: '#4f7a8a',
      colorTextQuaternary: sandyBrown,
      colorTextTertiary: '#e2ded1',
      handleBg: backgroundWhite,
      trackHeight: 24,
      trackMinWidth: 46,
      handleSize: 20,
    },
    Result: {
      colorTextHeading: '#2c3a4a',
      colorSuccess: '#3c763d',
      iconFontSize: 48,
      extraMargin: '3.5rem 0 0 0',
    },
  },
}

const ThemeProvider = ({ children }) => (
  <AntdRegistry>
    <ConfigProvider
      theme={theme}
      wave={{ disabled: true }}
      checkbox={{
        styles: ({ props }) =>
          props.disabled ? { icon: { borderColor: 'var(--ant-color-border-disabled)' } } : {},
      }}
    >
      {children}
    </ConfigProvider>
  </AntdRegistry>
)

export default ThemeProvider
