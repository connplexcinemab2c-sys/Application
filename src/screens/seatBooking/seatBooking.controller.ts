import {useIsFocused, useNavigation, useRoute} from '@react-navigation/native';
import moment from 'moment';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import RBSheet from 'react-native-raw-bottom-sheet';
import Snackbar from 'react-native-snackbar';
import axiosInstance from '../../services/api';
import constant from '../../services/config/constant';
import params from '../../services/config/params';
import {useAppSelector} from '../../services/config/redux/useReduxHooks';
import {getErrorMessage} from '../../utility/functions/comman';
import Log from '../../utility/log';
import {SeatBookingControllerProps} from './seatBooking.interface';

const seatBookingController = (): SeatBookingControllerProps => {
  const isFocused = useIsFocused();
  const refRBSheet = useRef<RBSheet | undefined>();
  const navigation = useNavigation<any>();
  const {token} = useAppSelector(state => state.UserReducer);
  const route: any = useRoute<any>();
  const flag = route?.params?.flag;
  const cinemaId = route?.params?.cinemaDetails?.cinemaId;
  const movieName = route?.params?.movieName;
  const showTime = moment(route?.params?.selectTime)?.format('dddd, D MMMM');
  const cinemaNumberId = route?.params?.cinemaDetails?.cinemaNumberId;
  const selectedDate = route?.params?.selectedDate;
  const showId = route?.params?.showId;
  const movieID = route?.params.movieDetail;
  const [modal, setModal] = useState<boolean>(false);
  const [selectedTime, setSelectedTime] = useState<string>(
    route?.params?.selectTime,
  );
  const [visible, setVisible] = useState<boolean>(false);
  const [pGroupCode, setPGroupCode] = useState<string>('');
  const [movieSessionId, setMovieSessionId] = useState<string>('');
  const [showObjId, setShowObjId] = useState<string>('');
  const [seatData, setSeatData] = useState<Array<any>>([]);
  const [selectedSeat, setSelectedSeat] = useState<Array<any>>([]);
  const [seatBookingData, setSeatBookingData] = useState<any>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [priceData, setPriceData] = useState<Array<any>>([]);
  const [seatLayout, setSeatLayout] = useState<Array<any>>([]);
  const [seatNumber, setSeatNumber] = useState<any[]>([]);
  const [selectedSeatsCount, setSelectedSeatsCount] = useState(0);
  const [movieTimings, setMovieTimings] = useState<any>([]);
  const [totalPrice, setTotalprice] = useState<number>(0);
  const [tempPrice, setTempPrice] = useState<Array<any>>([]);
  const [isTimeSelected, setIsTimeSelected] = useState(false);
  const [initBookingData, setInitBookingData] = useState<string>('');
  const [lastSeatData, setLastSeatData] = useState();
  const [addSeats, setAddSeats] = useState();
  const [tTypeCode, setTTypeCode] = useState<number>();
  const [disable, setDisable] = useState<boolean>(false);
  const [showSpinner, setShowSpinner] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [timingDetails, setTimingDetails] = useState<any>([]);
  const [area, setArea] = useState<number>(route?.params?.area);
  const [selectedSeatArea, setSelectedSeatArea] = useState('');
  const [bookingSessionId, setBookingSessionId] = useState<String>('');
  const lastFetchedSessionRef = useRef<string | number | null>(null);
  const layoutData = seatLayout;

  useEffect(() => {
    const list =
      timingDetails?.find((item: any) => {
        if (
          (showId &&
            (item?.showId === showId ||
              item?._id === showId ||
              item?.sessionId === showId)) ||
          (item?.sessionRealShow &&
            selectedTime &&
            moment(item.sessionRealShow).isSame(moment(selectedTime))) ||
          item?.sessionRealShow === selectedTime
        ) {
          return true;
        }
        return false;
      }) || timingDetails?.[0];

    if (list) {
      setPGroupCode(list?.pGroupCode);
      setMovieSessionId(list?.sessionId);
      setShowObjId(list?._id);
    }
  }, [selectedTime, timingDetails]);

  useEffect(() => {
    setSelectedTime(route?.params?.selectTime);
    getShowTiming();
  }, []);

  useEffect(() => {
    if (isFocused) {
      setBookingSessionId('');
      setSelectedSeatsCount(0);
      setSelectedSeat([]);
      setSeatNumber([]);
      setIsTimeSelected(false);
      setDisable(false);
      if (
        selectedTime &&
        movieSessionId &&
        lastFetchedSessionRef.current !== movieSessionId
      ) {
        setShowSpinner(true);
        getSeatLayout(movieSessionId);
      }
    } else {
      // Allow fresh seat-layout fetch when returning from Payment/back navigation
      lastFetchedSessionRef.current = null;
    }
  }, [isFocused, movieSessionId]);

  useEffect(() => {
    if (selectedTime && pGroupCode && lastFetchedSessionRef.current !== movieSessionId) {
      getPriceDetails(pGroupCode);
    }
  }, [pGroupCode]);

  useEffect(() => {
    if (seatData?.length > 0 && priceData?.length > 0) {
      handleSeatLayout(seatData, priceData);
    }
  }, [priceData, seatData, selectedTime]);

  const strSelectedSeats = useMemo(
    () =>
      seatLayout?.flatMap(
        area =>
          area?.rowData?.flatMap((row: any) =>
            row?.seatData
              ?.filter((seat: any) => seat?.strSeatStatus === '2')
              .map((seat: any) => ({
                ...seat,
                strAreaPrice: area?.area_price,
                strAreaDesc: area?.strAreaDesc,
                areaCode: area?.strAreaCode,
                areaNumber: area?.strAreaNum,
                SeatRowId: row?.intGridRowID,
                coupleRowId: `${row?.strRowPhyID}${seat?.strSeatNumber}`,
                dblSeatXPos: area?.dblSeatXPos,
              })),
          ) || [],
      ) || [],
    [seatLayout],
  );

  const strTotalPrice = useMemo(
    () =>
      strSelectedSeats.reduce(
        (total, seat) => total + Number(seat.strAreaPrice || 0),
        0,
      ),
    [strSelectedSeats],
  );

  useEffect(() => {
    if (priceData?.length && strSelectedSeats?.length) {
      const firstAreaCode = strSelectedSeats[0]?.areaCode;
      const code = priceData?.find(
        (item: any) =>
          item?.areaCatCode === firstAreaCode ||
          item?.areaCatCode?.toLowerCase() === firstAreaCode?.toLowerCase(),
      );
      setTTypeCode(code?.tTypeCode ?? priceData[0]?.tTypeCode);
    }
  }, [selectedSeat, priceData, seatLayout]);

  const onRefreshCall = () => {
    setRefreshing(true);
    getShowTiming();
  };

  const getShowTiming = async () => {
    /* API call for getting show timing */
    try {
      setShowSpinner(true);
      const formData = {
        id: `${cinemaNumberId}|${selectedDate}|${movieID}`,
      };
      const {data} = await axiosInstance.post(constant.getShowTime, formData);
      setRefreshing(false);
      setTimingDetails(data?.data);
      const list =
        data?.data?.find((item: any) => {
          if (
            (showId &&
              (item?.showId === showId ||
                item?._id === showId ||
                item?.sessionId === showId)) ||
            (item?.sessionRealShow &&
              selectedTime &&
              moment(item.sessionRealShow).isSame(moment(selectedTime))) ||
            item?.sessionRealShow === selectedTime
          ) {
            return true;
          }
          return false;
        }) || data?.data?.[0];

      if (list) {
        setPGroupCode(list?.pGroupCode);
        setMovieSessionId(list?.sessionId);
        setShowObjId(list?._id);
        if (list?.sessionId) {
          lastFetchedSessionRef.current = list.sessionId;
          Promise.all([
            list?.pGroupCode
              ? getPriceDetails(
                  list.pGroupCode,
                  list?.sessionRealShow || selectedTime,
                )
              : Promise.resolve(),
            getSeatLayout(list.sessionId),
          ]);
        }
      }
      const timingData = data?.data?.filter((item: any) =>
        moment(new Date())?.isBefore(moment(item?.sessionRealShow)),
      );
      setMovieTimings(timingData);
    } catch (error: any) {
      setShowSpinner(false);
      setRefreshing(false);
    }
  };

  const getPriceDetails = async (
    groupCode: any = pGroupCode,
    showTimeParam: any = selectedTime,
  ) => {
    /* API call for getting price details */
    if (!groupCode || !cinemaId) {
      return;
    }
    try {
      const priceDetailsUrl = `${constant.priceDetails}/${groupCode}/${cinemaId}?showTime=${showTimeParam}`;
      const {data} = await axiosInstance.get(priceDetailsUrl);
      setPriceData(data?.data);
    } catch (error: any) {
      setShowSpinner(false);
      setRefreshing(false);
    }
  };

  const getSeatLayout = async (sessionIdParam: any = movieSessionId) => {
    /* API call for getting seat layout */
    if (!sessionIdParam || !cinemaId) {
      return;
    }
    try {
      const seatLayoutUrl = `${constant.getSeatLayout}/${cinemaId}/${sessionIdParam}`;
      const {data} = await axiosInstance.get(seatLayoutUrl);
      function charCode(rowID: any) {
        return rowID.charCodeAt(0);
      }
      function isPrevRowValid(currRowID: any, prevRowID: any) {
        const currCode = charCode(currRowID);
        const prevCode = charCode(prevRowID);
        return (
          prevCode === currCode ||
          prevCode === currCode - 1 ||
          prevCode === currCode + 1
        );
      }
      function checkAndSortArray(arr: any) {
        if (!Array.isArray(arr) || arr.length === 0) return [];
        let shouldSort = false;
        for (let i = 1; i < arr.length; i++) {
          const prevRowID = arr[i - 1]?.rowData?.strRowPhyID;
          const currRowID = arr[i]?.rowData?.strRowPhyID;
          if (prevRowID && currRowID && !isPrevRowValid(currRowID, prevRowID)) {
            shouldSort = true;
            break;
          }
        }
        if (shouldSort) {
          const firstRowID = arr[0]?.rowData?.strRowPhyID;
          arr.sort((a: any, b: any) => {
            const aID = a?.rowData?.strRowPhyID || '';
            const bID = b?.rowData?.strRowPhyID || '';
            if (firstRowID !== 'A') {
              return aID.localeCompare(bID);
            } else {
              return bID.localeCompare(aID);
            }
          });
        }
        return arr;
      }
      const rawSeatData = Array.isArray(data?.data?.data)
        ? data?.data?.data
        : Array.isArray(data?.data)
        ? data?.data
        : [];
      const sortedArray = checkAndSortArray(rawSeatData);
      setSeatData(sortedArray);
    } catch (error: any) {
      setShowSpinner(false);
      setRefreshing(false);
      Log('get seat errrror', error);
      // Snackbar.show({
      //   text: error?.response?.data?.message ?? 'Something went wrong',
      // });
    }
  };

  const handleSeatLayout = (
    newSeatLayout: Array<any>,
    areaData: Array<any>,
  ) => {
    const areaPriceMap = new Map<string, any>();
    areaData?.forEach(item => {
      if (item?.areaCatCode) {
        areaPriceMap.set(item.areaCatCode, item);
      }
    });

    const areaMap = new Map<string, any>();
    for (let i = 0; i < newSeatLayout.length; i++) {
      const entry = newSeatLayout[i];
      const areaCode = entry?.colData?.strAreaCode;
      const rowId = entry?.rowData?.strRowPhyID;
      if (!areaCode || !rowId || !entry?.seatData) {
        continue;
      }

      let areaEntry = areaMap.get(areaCode);
      if (!areaEntry) {
        const area = areaPriceMap.get(areaCode);
        areaEntry = {
          ...entry.colData,
          area_price: area?.currentPrice,
          priceTax1: area?.priceTax1,
          priceTax2: area?.priceTax2,
          priceTax3: area?.priceTax3,
          priceTax4: area?.priceTax4,
          priceSequence: area?.priceSequence,
          priceAdditionalPrice: area?.pPack3DCharge || 0.0,
          _rowMap: new Map<string, any>(),
        };
        areaMap.set(areaCode, areaEntry);
      }

      let rowEntry = areaEntry._rowMap.get(rowId);
      if (!rowEntry) {
        rowEntry = {
          ...entry.rowData,
          seatData: [],
        };
        areaEntry._rowMap.set(rowId, rowEntry);
      }
      rowEntry.seatData.push(entry.seatData);
    }

    const actualData: any[] = [];
    areaMap.forEach(areaEntry => {
      const rows: any[] = [];
      areaEntry._rowMap.forEach((rowEntry: any) => {
        rowEntry.seatData.reverse();
        rows.push(rowEntry);
      });
      rows.reverse();
      const {_rowMap, ...cleanArea} = areaEntry;
      cleanArea.rowData = rows;
      actualData.push(cleanArea);
    });
    actualData.reverse();

    setSeatLayout(actualData);
    setRefreshing(false);
    setShowSpinner(false);
  };

  const onSeatClick = (
    key: any,
    item: any,
    price: number,
    index: number,
    newIndex: number,
    keys: number,
  ): void => {
    const targetRow = seatLayout[index]?.rowData?.[keys];
    const targetSeat = targetRow?.seatData?.[newIndex];
    if (!targetRow || !targetSeat) {
      return;
    }
    let seatStatus = targetSeat?.strSeatStatus;
    let dataOfSeat = {
      areaCode: seatLayout[index]?.strAreaCode,
      areaNumber: seatLayout[index]?.strAreaNum,
      SeatRowId: targetRow?.intGridRowID,
      seatNumber: targetSeat?.intGridSeatNum,
    };
    const coupleRowId = `${targetRow?.strRowPhyID}${targetRow?.intGridRowID}`;
    const coupleSeatNumber = targetSeat?.strSeatNumber;
    const addedSeats =
      targetRow?.seatData
        ?.filter(
          (seatItem: any) =>
            seatItem?.strSeatNumber === coupleSeatNumber &&
            seatItem?.strSeatStatus !== '-1',
        )
        ?.map((seatItem: any) => ({
          areaCode: seatLayout[index]?.strAreaCode,
          areaNumber: seatLayout[index]?.strAreaNum,
          SeatRowId: targetRow?.intGridRowID,
          seatNumber: seatItem?.intGridSeatNum,
          coupleRowId: coupleRowId,
          dblSeatXPos: seatItem?.dblSeatXPos,
          strSeatNumber: coupleSeatNumber,
        })) || [];
    if (
      seatLayout[index]?.strAreaDesc?.split(' ')[0]?.toLowerCase() == 'couple'
    ) {
      if (seatStatus === '0') {
        if (strSelectedSeats?.length + addedSeats.length <= 10) {
          const updatedSeat = [...selectedSeat, ...addedSeats];
          setSelectedSeat(updatedSeat);
          setSeatLayout(prev =>
            prev.map((area, areaIdx) => {
              if (areaIdx !== index) {
                return area;
              }
              return {
                ...area,
                rowData: area.rowData?.map((row: any, rowIdx: number) =>
                  rowIdx !== keys
                    ? row
                    : {
                        ...row,
                        seatData: row.seatData?.map((seat: any) =>
                          seat?.strSeatNumber === coupleSeatNumber &&
                          seat?.strSeatStatus !== '-1'
                            ? {...seat, strSeatStatus: '2'}
                            : seat,
                        ),
                      },
                ),
              };
            }),
          );
          setSelectedSeatsCount(updatedSeat?.length);
          const updatedSeatNumber = addedSeats?.map(
            (seatItem: any) =>
              `${seatItem?.coupleRowId?.slice(0, 1)}${seatItem?.strSeatNumber}`,
          );
          setSeatNumber([...seatNumber, ...updatedSeatNumber]);
        } else {
          setModal(true);
        }
        handleChangeArea(index);
        setIsTimeSelected(true);
      } else if (seatStatus === '2') {
        setSeatLayout(prev =>
          prev.map((area, areaIdx) => {
            if (areaIdx !== index) {
              return area;
            }
            return {
              ...area,
              rowData: area.rowData?.map((row: any, rowIdx: number) =>
                rowIdx !== keys
                  ? row
                  : {
                      ...row,
                      seatData: row.seatData?.map((seat: any) =>
                        seat?.strSeatNumber === coupleSeatNumber &&
                        seat?.strSeatStatus === '2'
                          ? {...seat, strSeatStatus: '0'}
                          : seat,
                      ),
                    },
              ),
            };
          }),
        );
        setSelectedSeatsCount(Math.max(0, selectedSeatsCount - addedSeats.length));
        setIsTimeSelected(strSelectedSeats?.length > addedSeats.length);
        const list = seatNumber?.filter(
          value => value !== `${key}${item?.strSeatNumber}`,
        );
        setSeatNumber([...list]);
        const updatedSeats = selectedSeat?.filter(
          val =>
            val?.strSeatNumber !== coupleSeatNumber ||
            val?.coupleRowId !== coupleRowId,
        );
        setSelectedSeat(updatedSeats);
      }
    } else {
      if (seatStatus === '0') {
        if (strSelectedSeats?.length < 10) {
          const filtered = selectedSeat?.filter(
            item => item?.areaCode === dataOfSeat?.areaCode,
          );
          if (!filtered?.length && selectedSeat?.length > 0) {
            const updatedSeat = [...filtered, dataOfSeat];
            setSelectedSeat(updatedSeat);
            setSeatLayout((data: any) => {
              let layout = [...data];
              layout?.map((item, index1) => {
                item?.rowData?.map((rows: any, index2: any) => {
                  rows?.seatData?.map((seats: any, index3: any) => {
                    if (
                      layout[index1]?.rowData[index2]?.seatData[index3]
                        ?.strSeatStatus === '2'
                    ) {
                      layout[index1].rowData[index2].seatData[
                        index3
                      ].strSeatStatus = '0';
                    }
                  });
                });
              });
              layout[index].rowData[keys].seatData[newIndex].strSeatStatus =
                '2';
              return layout;
            });
            setSelectedSeatsCount(updatedSeat?.length);
            setSeatNumber([`${key}${item?.strSeatNumber}`]);
            // setTempPrice([price]);
            // setTotalprice(price);
          } else {
            const updatedSeat = [...selectedSeat, dataOfSeat];
            setSelectedSeat(updatedSeat);
            seatLayout[index].rowData[keys].seatData[newIndex].strSeatStatus =
              '2';
            setSeatLayout([...seatLayout]);
            setSelectedSeatsCount(updatedSeat?.length);
            setSeatNumber([...seatNumber, `${key}${item?.strSeatNumber}`]);
            // const updatedPrice = [...tempPrice, price];
            // setTempPrice(updatedPrice);
            // const total = updatedPrice?.reduce(
            //   (acc, current) => acc + current,
            //   0,
            // );
            // setTotalprice(total);
          }
          setIsTimeSelected(true);
        } else {
          setModal(true);
        }
        handleChangeArea(index);
      } else if (seatStatus === '2') {
        seatLayout[index].rowData[keys].seatData[newIndex].strSeatStatus = '0';
        // tempPrice.pop();
        setSeatLayout([...seatLayout]);
        // setTempPrice([...tempPrice]);
        // const total = tempPrice?.reduce((acc, current) => acc + current, 0);
        // setTotalprice(total);
        setSelectedSeatsCount(selectedSeatsCount - 1);
        // setDisable(tempPrice.length === 0);
        setIsTimeSelected(strSelectedSeats?.length > 0);
        const list = seatNumber?.filter(
          value => value !== `${key}${item?.strSeatNumber}`,
        );
        setSeatNumber([...list]);
        setSelectedSeat(prev => {
          const arr = prev?.filter(item => {
            return (
              `${item?.seatNumber}${item?.SeatRowId}` !==
              `${seatLayout[index]?.rowData[keys]?.seatData[newIndex]?.intGridSeatNum}${seatLayout[index]?.rowData[keys]?.intGridRowID}`
            );
          });
          return arr;
        });
      }
    }
  };

  const handleChangeArea = (index1: number) => {
    if (
      selectedSeatArea != '' &&
      seatLayout[index1]?.strAreaDesc !== selectedSeatArea
    ) {
      setSeatLayout(e => {
        let arr = [...e];
        arr.forEach((item, index01) => {
          item.rowData?.map((rows: any, index02: number) => {
            rows.seatData?.map((seats: any, index03: number) => {
              if (
                arr[index01].rowData[index02].seatData[index03]
                  .strSeatStatus === '2' &&
                item.strAreaDesc == selectedSeatArea
              ) {
                arr[index01].rowData[index02].seatData[index03].strSeatStatus =
                  '0';
              }
              return false;
            });
            return false;
          });
          return false;
        });
        return arr;
      });
      // if (selectedSeats.length === 10) {
      //   handleSeatSelect(index1, index2, index3);
      // }
    }
  };

  const selectTime = (time: string): void => {
    setSelectedTime(time);
    setIsTimeSelected(false);
    if (time !== selectedTime) {
      setShowSpinner(true);
      setPriceData(priceData.map(item => ({...item, price: 0})));
      setSelectedSeatsCount(0);
      setSelectedSeat([]);
      setSeatNumber([]);
      const matchedShow = timingDetails?.find(
        (item: any) =>
          (item?.sessionRealShow &&
            moment(item.sessionRealShow).isSame(moment(time))) ||
          item?.sessionRealShow === time,
      );
      if (matchedShow?.sessionId) {
        lastFetchedSessionRef.current = matchedShow.sessionId;
        setPGroupCode(matchedShow?.pGroupCode);
        setMovieSessionId(matchedShow?.sessionId);
        setShowObjId(matchedShow?._id);
        Promise.all([
          matchedShow?.pGroupCode
            ? getPriceDetails(matchedShow.pGroupCode, time)
            : Promise.resolve(),
          getSeatLayout(matchedShow.sessionId),
        ]);
      }
    }
  };

  const onSetSeats = async (transactionId: string, sessionId: string, currentSessionId?: any) => {
    /* API call for reserving seats for session */
    const effectiveSessionId = currentSessionId || movieSessionId;
    const seatNumbers = `|${strSelectedSeats?.length}${strSelectedSeats
      ?.map(
        detail =>
          `|${detail.areaCode}|${detail.areaNumber}|${detail.SeatRowId}|${detail.intGridSeatNum}`,
      )
      .join('')}|`;
    const formData = new URLSearchParams();
    formData.append('cinemaId', cinemaId);
    formData.append('cinemaObjId', cinemaNumberId);
    formData.append('movieObjId', route?.params.movieDetail);
    formData.append('showObjId', showObjId || showId || '');
    formData.append('strTransId', transactionId);
    formData.append('lngSessionId', (effectiveSessionId || '').toString());
    formData.append('strSelectedSeats', seatNumbers);
    try {
      const {data} = await axiosInstance.post(
        constant.setSeats,
        formData.toString(),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );
      setLoading(false);
      setDisable(false);
      refRBSheet?.current?.close();
      if (data?.data) {
        const filterSeats = strSelectedSeats.map(seat => seat?.coupleRowId);
        const newData = {
          selectedSeatTime: new Date(),
          id: cinemaNumberId,
          cinemaName: cinemaId,
          transactionId: transactionId,
          movieId: route?.params?.movieDetail,
          totalTicket: strSelectedSeats?.length,
          ticketPrice: strTotalPrice,
          time: selectedTime,
          selectedSeat: filterSeats,
          movieSessionId: effectiveSessionId,
          pGroupCode: pGroupCode,
          areaCatCode: strSelectedSeats[0]?.areaCode,
          flag: flag,
          language: route?.params?.language,
          filmCode: route?.params?.filmCode,
          sessionId: sessionId,
        };
        setTimeout(() => {
          navigation.navigate('payment', newData);
        }, 300);
      } else {
        const errorMsg = getErrorMessage(
          {response: {data}},
          'Failed to reserve selected seats. Please try selecting different seats.',
        );
        Snackbar.show({
          text: errorMsg,
          duration: 3000,
        });
      }
      setLastSeatData(data?.data?.data);
      Log('set seat response', data);
    } catch (error: any) {
      setLoading(false);
      setDisable(false);
      refRBSheet?.current?.close();
      const errorMsg =
        (typeof error?.response?.data?.message === 'string'
          ? error?.response?.data?.message
          : null) ??
        (typeof error?.response?.data?.data === 'string'
          ? error?.response?.data?.data
          : null) ??
        error?.message ??
        'Something went wrong while confirming seats';
      Snackbar.show({
        text: errorMsg,
        duration: 3000,
      });
      Log('set seat error', error?.response);
    }
  };

  const addMovieSeats = async (transactionId: string, sessionId: string) => {
    /* API call for adding seats */
    try {
      let resolvedTTypeCode = tTypeCode;
      if (!resolvedTTypeCode && priceData?.length) {
        const targetAreaCode = strSelectedSeats?.[0]?.areaCode;
        const matched = priceData?.find(
          (item: any) =>
            item?.areaCatCode === targetAreaCode ||
            item?.areaCatCode?.toLowerCase() === targetAreaCode?.toLowerCase(),
        );
        resolvedTTypeCode = matched?.tTypeCode ?? priceData?.[0]?.tTypeCode;
      }

      if (!resolvedTTypeCode) {
        setLoading(false);
        setDisable(false);
        refRBSheet?.current?.close();
        Snackbar.show({
          text: 'Unable to get ticket pricing. Please select your seats again.',
          duration: 3000,
        });
        return;
      }

      let activeSessionId = movieSessionId;
      if (!activeSessionId && timingDetails?.length) {
        const matchedShow =
          timingDetails.find(
            (item: any) =>
              item?.showId === showId ||
              item?._id === showId ||
              item?.sessionId === showId ||
              (selectedTime &&
                moment(item?.sessionRealShow).isSame(moment(selectedTime))),
          ) || timingDetails[0];
        activeSessionId = matchedShow?.sessionId;
      }

      const formData = {
        [params.id]: `${cinemaId}|${transactionId}|${activeSessionId}|${resolvedTTypeCode}|${strSelectedSeats?.length}`,
        [params.showId]: showId || showObjId,
      };
      const {data} = await axiosInstance.post(constant.addSeats, formData);

      const isSuccess =
        data?.data?.Status == 1 ||
        data?.data?.Status === '1' ||
        data?.data?.Status === 1 ||
        (data?.status === 200 && data?.data?.data?.strTransId);

      if (isSuccess) {
        setAddSeats(data?.data?.data);
        onSetSeats(
          data?.data?.data?.strTransId || transactionId,
          sessionId,
          activeSessionId,
        );
      } else {
        setLoading(false);
        setDisable(false);
        refRBSheet?.current?.close();
        const errorMsg =
          typeof data?.data?.Message === 'string' && data.data.Message.trim()
            ? data.data.Message
            : getErrorMessage(
                {response: {data: data?.data || data}},
                'Failed to reserve seats. Please try again.',
              );
        Snackbar.show({
          text: errorMsg,
          duration: 3000,
        });
      }
      Log('add response', data?.data);
    } catch (error: any) {
      setLoading(false);
      setDisable(false);
      refRBSheet?.current?.close();
      const errorMessage =
        (typeof error?.response?.data?.message === 'string'
          ? error?.response?.data?.message
          : null) ??
        (typeof error?.response?.data?.data === 'string'
          ? error?.response?.data?.data
          : null) ??
        error?.message ??
        'Failed to add seats. Please try again.';
      Snackbar.show({
        text: errorMessage,
        duration: 3000,
      });
      Log('add error', error?.response?.data);
    }
  };

  const checkStatus = () => {
    if (token) {
      onInitBooking();
    } else {
      refRBSheet?.current?.close();
      setTimeout(() => {
        setVisible(true);
      }, 500);
    }
  };

  const onInitBooking = async () => {
    /* API call for init booking */
    try {
      setLoading(true);
      setDisable(true);
      const {data} = await axiosInstance.get(
        `${constant.initBooking}/${cinemaId}/${route?.params?.movieDetail}`,
        {
          headers: {
            auth: token,
          },
        },
      );
      console.log('data');
      if (data?.data) {
        addMovieSeats(data?.data?.initTransId, data?.data?.bookingSessionId);
        setInitBookingData(data?.data);
        setBookingSessionId(data?.data?.bookingSessionId);
      } else {
        setLoading(false);
        setDisable(false);
        refRBSheet?.current?.close();
        Snackbar.show({
          text: getErrorMessage(
            {response: {data}},
            'Failed to initialize booking. Please try again.',
          ),
          duration: 3000,
        });
      }
    } catch (error: any) {
      setLoading(false);
      setDisable(false);
      refRBSheet?.current?.close();
      const errorMessage =
        (typeof error?.response?.data?.message === 'string'
          ? error?.response?.data?.message
          : null) ??
        (typeof error?.response?.data?.data === 'string'
          ? error?.response?.data?.data
          : null) ??
        error?.message ??
        'Failed to start booking session. Please try again.';
      Snackbar.show({
        text: errorMessage,
        duration: 3000,
      });
      if (error?.response?.data?.status == 409) {
        navigation.navigate('bottom', {screen: 'homeScreen'});
      }
      Log('iniit error', error?.response);
    }
  };

  const closeSheet = () => {
    refRBSheet?.current?.close();
  };

  return {
    selectTime,
    onSeatClick,
    loading,
    seatBookingData,
    setSeatBookingData,
    movieTimings,
    selectedTime,
    isTimeSelected,
    setIsTimeSelected,
    refRBSheet,
    initBookingData,
    setInitBookingData,
    checkStatus,
    addSeats,
    setAddSeats,
    lastSeatData,
    setLastSeatData,
    selectedSeat,
    movieName,
    showTime,
    modal,
    setModal,
    disable,
    showSpinner,
    layoutData,
    setArea,
    closeSheet,
    refreshing,
    onRefreshCall,
    visible,
    setVisible,
    seatLayout,
    setSelectedSeatArea,
    strTotalPrice,
    strSelectedSeats,
  };
};

export default seatBookingController;
